(function(root){
  "use strict";
  var ITERATIONS=600000,encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true});
  function encode(bytes){var text="";bytes=new Uint8Array(bytes);for(var index=0;index<bytes.length;index++)text+=String.fromCharCode(bytes[index]);return btoa(text)}
  function decode(text){var binary=atob(text),bytes=new Uint8Array(binary.length);for(var index=0;index<binary.length;index++)bytes[index]=binary.charCodeAt(index);return bytes}
  function random(length){return crypto.getRandomValues(new Uint8Array(length))}
  async function derive(password,salt){var material=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:salt,iterations:ITERATIONS},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
  async function create(password){if(typeof password!=="string"||password.length<12)throw new Error("password");var salt=random(16);return{salt:encode(salt),key:await derive(password,salt)}}
  async function seal(value,context){var iv=random(12),data=encoder.encode(JSON.stringify(value));var ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv:iv,additionalData:encoder.encode("spese-vault-v1")},context.key,data);return{format:"spese-vault",version:1,kdf:"PBKDF2-SHA256",iterations:ITERATIONS,salt:context.salt,iv:encode(iv),data:encode(ciphertext)}}
  async function open(envelope,password){
    if(!envelope||envelope.format!=="spese-vault"||envelope.version!==1||envelope.kdf!=="PBKDF2-SHA256"||envelope.iterations!==ITERATIONS||typeof envelope.salt!=="string"||typeof envelope.iv!=="string"||typeof envelope.data!=="string")throw new Error("formato");
    var salt=decode(envelope.salt),iv=decode(envelope.iv),ciphertext=decode(envelope.data);if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw new Error("formato");
    var context={salt:envelope.salt,key:await derive(password,salt)};
    var plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:iv,additionalData:encoder.encode("spese-vault-v1")},context.key,ciphertext);
    return{value:JSON.parse(decoder.decode(plain)),context:context};
  }
  root.SpeseVault={create:create,seal:seal,open:open};
})(globalThis);