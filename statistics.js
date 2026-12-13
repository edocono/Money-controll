(function(root){
  "use strict";
  function monthIndex(value){return Number(value.slice(0,4))*12+Number(value.slice(5,7))-1}
  function monthString(index){return Math.floor(index/12)+"-"+String(index%12+1).padStart(2,"0")}
  function plan(state,index,ignoreOverrides){
    var config=state.planning,key=monthString(index),chosen=null;
    if(!ignoreOverrides&&config&&config.overrides&&Object.prototype.hasOwnProperty.call(config.overrides,key))return{mode:"target",value:config.overrides[key],override:true};
    if(config&&Array.isArray(config.rules))config.rules.forEach(function(rule){if(monthIndex(rule.from)<=index&&(!chosen||rule.from>chosen.from))chosen=rule});
    if(chosen)return{mode:chosen.mode,value:chosen.value,override:false};
    if(config)return{mode:"none",value:0,override:false};
    if(state.target>0)return{mode:"target",value:state.target,override:false};
    if(state.budget>0)return{mode:"budget",value:state.budget,override:false};
    return{mode:"none",value:0,override:false};
  }
  function plannedBudget(state,index,income){var selected=plan(state,index);return selected.mode==="target"?income-selected.value:selected.mode==="budget"?selected.value:0}
  function ensurePlanning(state){if(!state.planning){var initial=plan(state,0);state.planning={rules:[{from:"0001-01",mode:initial.mode,value:initial.value}],overrides:{}}}return state.planning}
  function setStandardTarget(state,index,value){var config=ensurePlanning(state),key=monthString(index);config.rules=config.rules.filter(function(rule){return rule.from!==key});config.rules.push({from:key,mode:value===null?"none":"target",value:value===null?0:value})}
  function setMonthlyTarget(state,index,value){if(value===null&&!state.planning)return;var config=ensurePlanning(state),key=monthString(index);if(value===null)delete config.overrides[key];else config.overrides[key]=value}
  function occurrence(entry,index){
    if(index<monthIndex(entry.m)||(entry.t&&index>monthIndex(entry.t)))return null;
    var key=monthString(index),exceptions=entry.exceptions;
    if(exceptions&&Object.prototype.hasOwnProperty.call(exceptions,key)){var change=exceptions[key];if(change===null)return null;var item=Object.assign({},entry);["a","c","i","n"].forEach(function(field){if(Object.prototype.hasOwnProperty.call(change,field))item[field]=change[field]});return item}
    return entry;
  }
  function balance(state,today){
    if(!state.setup)return null;
    var setup=state.setup,total=setup.bal,modern=Array.isArray(setup.baseline);
    if(today<setup.dt)return total;
    if(modern)setup.baseline.forEach(function(entry){total-=entry.value});
    (state.exp||[]).forEach(function(entry){if((modern?entry.d>=setup.dt:entry.d>setup.dt)&&entry.d<=today)total+=entry.i?entry.a:-entry.a});
    (state.rec||[]).forEach(function(entry){var first=Math.max(monthIndex(entry.m),monthIndex(setup.dt)+1),last=Math.min(monthIndex(today),entry.t?monthIndex(entry.t):monthIndex(today));for(var index=first;index<=last;index++){var item=occurrence(entry,index);if(item)total+=(item.i?1:-1)*item.a}});
    return total;
  }
  function movements(state,options){
    var first=options.fromYear*12,last=options.toYear*12+11,results=[];
    function add(row){var displayed=Math.round((row.amount+Number.EPSILON)*100)/100;if(options.month&&row.index%12+1!==options.month)return;if(options.category&&row.category!==options.category)return;if(options.type&&row.type!==options.type)return;if(options.min!==null&&displayed<options.min)return;if(options.max!==null&&displayed>options.max)return;if(options.query&&((row.note||"")+" "+row.category).toLocaleLowerCase("it-IT").indexOf(options.query.toLocaleLowerCase("it-IT"))<0)return;results.push(row)}
    (state.exp||[]).forEach(function(entry){var duration=entry.k||1,start=options.basis==="competence"?monthIndex(entry.m||entry.d.slice(0,7)):monthIndex(entry.d),end=options.basis==="competence"?start+duration-1:start;for(var index=Math.max(first,start);index<=Math.min(last,end);index++)add({kind:"movement",id:entry.id,index:index,date:entry.d,amount:options.basis==="competence"?entry.a/duration:entry.a,category:entry.c,note:entry.n||"",type:entry.i?"income":"expense",months:duration})});
    (state.rec||[]).forEach(function(entry){var start=Math.max(first,monthIndex(entry.m)),end=Math.min(last,entry.t?monthIndex(entry.t):last);for(var index=start;index<=end;index++){var item=occurrence(entry,index);if(item)add({kind:"recurring",id:entry.id,index:index,date:monthString(index),amount:item.a,category:item.c,note:item.n||"",type:item.i?"income":"expense",months:1})}});
    return results.sort(function(left,right){return right.index-left.index||right.date.localeCompare(left.date)||right.id-left.id});
  }
  function month(state,index,mode,today){
    var result={income:0,expense:0,saving:0,hasData:false,categories:Object.create(null),plannedIncome:0,plannedExpense:0};
    (state.exp||[]).forEach(function(entry){
      var start=monthIndex(entry.m||entry.d.slice(0,7)),duration=entry.k||1,value=0;
      if(mode==="cassa"){if(monthIndex(entry.d)===index&&entry.d<=today)value=entry.a}
      else if(index>=start&&index<start+duration)value=entry.a/duration;
      if(!value)return;result.hasData=true;
      if(entry.i)result.income+=value;else{result.expense+=value;result.categories[entry.c]=(result.categories[entry.c]||0)+value}
    });
    (state.rec||[]).forEach(function(entry){
      var item=occurrence(entry,index);if(!item)return;
      if(mode==="cassa"){if(item.i)result.plannedIncome+=item.a;else result.plannedExpense+=item.a;return}
      result.hasData=true;if(item.i)result.income+=item.a;else{result.expense+=item.a;result.categories[item.c]=(result.categories[item.c]||0)+item.a}
    });
    result.saving=result.income-result.expense;return result;
  }
  function median(values){var sorted=values.slice().sort(function(a,b){return a-b}),middle=Math.floor(sorted.length/2);return sorted.length?(sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2):0}
  function estimateIncome(state,today,count,horizon){
    var now=monthIndex(today),values=[];count=count||6;horizon=horizon||24;
    for(var index=now-1;index>=now-horizon&&values.length<count;index--){var item=month(state,index,"competenza",today);if(item.income>0)values.push(item.income)}
    return median(values);
  }
  function year(state,selectedYear,mode,today){
    var now=monthIndex(today),first=selectedYear*12,last=Math.min(first+11,now),months=[],income=0,expense=0,saving=0,completedSaving=0,completedCount=0,categories=Object.create(null);
    for(var index=first;index<=last;index++){
      var item=month(state,index,mode,today);item.index=index;months.push(item);
      if(!item.hasData)continue;income+=item.income;expense+=item.expense;saving+=item.saving;
      if(index<now){completedSaving+=item.saving;completedCount++}
      Object.keys(item.categories).forEach(function(category){categories[category]=(categories[category]||0)+item.categories[category]});
    }
    return{months:months,income:income,expense:expense,saving:saving,completedCount:completedCount,average:completedCount?completedSaving/completedCount:null,categories:categories};
  }
  function compare(state,selectedYear,mode,today){
    var now=monthIndex(today),first=selectedYear*12,last=Math.min(first+11,now-1),currentSaving=0,previousSaving=0,currentExpense=0,previousExpense=0,count=0,currentCategories=Object.create(null),previousCategories=Object.create(null);
    for(var index=first;index<=last;index++){
      var current=month(state,index,mode,today),previous=month(state,index-12,mode,today);
      if(!current.hasData||!previous.hasData)continue;
      currentSaving+=current.saving;previousSaving+=previous.saving;currentExpense+=current.expense;previousExpense+=previous.expense;count++;
      Object.keys(current.categories).forEach(function(category){currentCategories[category]=(currentCategories[category]||0)+current.categories[category]});
      Object.keys(previous.categories).forEach(function(category){previousCategories[category]=(previousCategories[category]||0)+previous.categories[category]});
    }
    return{count:count,currentSaving:currentSaving,previousSaving:previousSaving,currentExpense:currentExpense,previousExpense:previousExpense,currentCategories:currentCategories,previousCategories:previousCategories};
  }
  root.SpeseStatistics={month:month,year:year,compare:compare,occurrence:occurrence,balance:balance,movements:movements,plan:plan,plannedBudget:plannedBudget,estimateIncome:estimateIncome,setStandardTarget:setStandardTarget,setMonthlyTarget:setMonthlyTarget};
})(globalThis);