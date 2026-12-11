# Money-controll

L'app e una PWA: il codice puo essere pubblicato su GitHub Pages; l'archivio cifrato viene salvato in un repository GitHub privato separato. Per usare l'app su iPhone servono HTTPS e Safari; dopo la prima apertura si puo aggiungere alla schermata Home.

## Sicurezza e limiti

- La password dell'archivio non viene inviata a GitHub e non e recuperabile. Conservala in un gestore password.
- Il file remoto e i nuovi dati locali sono cifrati con AES-256-GCM; la chiave e derivata dalla password con PBKDF2-SHA-256 (600.000 iterazioni). Il token e incluso solo nell'archivio cifrato locale, non nel file remoto o nei backup esportati.
- La cifratura non protegge da codice dell'app compromesso o da un dispositivo compromesso mentre l'archivio e sbloccato. Proteggi account e processo di pubblicazione GitHub con autenticazione a due fattori e permessi minimi.
- Il token GitHub funziona senza chiedere il secondo fattore a ogni utilizzo. Se sospetti una fuga, revocalo su GitHub.
- Le versioni precedenti dell'app potrebbero aver salvato dati e token in chiaro nel browser o in un repository. La cifratura non elimina copie, backup o versioni Git precedenti. Il pulsante di rimozione pulisce solo le vecchie chiavi locali dell'origine corrente e non garantisce la cancellazione fisica.
- I CSV esportati e il testo copiato dalle spese non sono cifrati. Non pubblicare dati, token o backup non cifrati nel repository pubblico.
- La cronologia Git non e un backup indipendente. Conserva backup cifrati separati e verifica periodicamente il ripristino.

## Preparazione GitHub

1. Crea un repository pubblico per il codice e pubblicalo con GitHub Pages su HTTPS. Non inserire dati personali ne token nel repository del codice.
2. Crea un secondo repository **privato** per i dati e inizializzalo con un README senza informazioni personali, cosi esiste un branch predefinito. Non attivare GitHub Pages per questo repository.
3. Nelle impostazioni di GitHub crea un fine-grained personal access token limitato al solo repository privato, con permesso repository **Contents: Read and write** e una scadenza. La lettura dei metadati del repository deve essere consentita. Non condividere il token in chat o nel codice.
4. Su iPhone apri l'indirizzo HTTPS in Safari e aggiungilo alla schermata Home. Apri l'app installata e crea una password di almeno 12 caratteri.
5. In Impostazioni inserisci `utente/repository` e il token direttamente nell'app. La prima sincronizzazione scrive solo il file `spese.cifrato.json` nel repository privato. Aspetta il messaggio **Salvato su GitHub**.
6. Esporta un backup cifrato su File/iCloud Drive e verifica il ripristino. Se l'app segnala vecchie copie in chiaro, rimuovile solo dopo aver verificato il backup e revoca eventuali token precedenti.

## Recupero e sincronizzazione

Su un nuovo dispositivo apri l'app, seleziona **Accedi a un archivio esistente** e inserisci repository, token valido e la stessa password del file remoto. L'app verifica il repository privato e decifra l'archivio prima di creare una copia locale cifrata. Se esistono vecchi dati locali chiede conferma e non elimina le vecchie copie. Se viene segnalato un conflitto, scegli la copia online solo dopo aver verificato quale copia vuoi conservare. I backup cifrati richiedono la password con cui sono stati creati e non contengono il token.

L'app conserva modifiche locali cifrate quando non e disponibile la rete. Non sono protette dalla perdita del telefono finche non compare **Salvato su GitHub**. In caso di conflitto nessuna copia viene sostituita automaticamente: esporta un backup prima di scegliere. In secondo piano l'app nasconde i contenuti e richiede nuovamente la password dopo un minuto; il sistema puo chiuderla prima. Se il sistema sospende l'esecuzione, il blocco viene applicato al ritorno in primo piano e la chiave puo restare in memoria fino a quel momento.

Prima di usare dati reali, verifica su iPhone l'accesso, il salvataggio online, il blocco, il backup su File, il ripristino e il funzionamento con rete assente. GitHub puo limitare le richieste o risultare temporaneamente non disponibile.

## Configurazione e statistiche

La configurazione guidata permette di recuperare un archivio oppure impostare repository, saldo iniziale, obiettivo standard di risparmio, entrate ricorrenti e categorie. Le modifiche al profilo vengono applicate alla conferma; il recupero da GitHub richiede una conferma separata.

L'obiettivo standard si imposta nelle Impostazioni e, quando viene modificato, vale dal mese corrente in avanti senza cambiare i valori precedenti. In Movimenti si puo salvare un obiettivo diverso per il mese visualizzato o ripristinare lo standard. L'importo disponibile e calcolato come entrate meno obiettivo, tenendo conto del riporto. Un vecchio budget resta attivo finche non viene sostituito esplicitamente con un obiettivo; la sua storia viene conservata. Le eccezioni mensili hanno priorita sul valore standard e rimangono valide quando questo cambia.

Gli obiettivi e le eccezioni sono inclusi nell'archivio cifrato e nei backup. Aggiorna tutte le installazioni dell'app prima di modificarli: le versioni precedenti non conoscono il nuovo formato e potrebbero ignorarlo o sovrascriverlo.

In Statistiche, la vista per competenza include le quote spalmate e le ricorrenze programmate, anche future nel mese corrente. La vista per cassa usa i movimenti con data fino a oggi ed esclude le ricorrenze, che non hanno una data di pagamento verificata. La media considera i mesi conclusi con dati; i confronti annuali usano solo mesi conclusi con dati in entrambi gli anni. La presenza di movimenti non garantisce che tutti i dati del mese siano stati registrati.

## Modifiche e saldo

La sezione Movimenti comprende la vista mensile, il calendario annuale e la ricerca su uno o piu anni. La ricerca puo filtrare mese, tipo, categoria, importo e testo. Per pagamento mostra una sola volta l'importo intero; per competenza mostra le quote nei mesi interessati. Le ricorrenze sono indicate come programmate.

Aprendo una ricorrenza si puo scegliere se modificare o saltare il mese selezionato oppure intervenire sull'intera serie. Un mese saltato resta visibile e puo essere riattivato salvandolo. Le eccezioni gia presenti restano valide quando si modifica la serie.

L'app conserva una sola eliminazione annullabile, cifrata insieme ai dati e inclusa nel backup; una nuova eliminazione sostituisce la precedente. Creare un nuovo backup non elimina le copie esportate in precedenza, ne le vecchie versioni nella cronologia Git.

I movimenti gia registrati nella data del saldo iniziale sono considerati inclusi nel saldo inserito. Aggiunte, modifiche o cancellazioni successive a quei movimenti aggiornano il saldo. I profili precedenti vengono migrati senza cambiare il valore iniziale. Le ricorrenze non hanno un giorno di pagamento: il mese del saldo iniziale resta escluso dal calcolo del saldo, come in precedenza.

L'app avvisa quando GitHub rifiuta l'autenticazione, ma non conosce in anticipo la scadenza del token. Aggiorna tutte le installazioni dell'app prima di usare le eccezioni mensili, per evitare che vecchie versioni le ignorino o le sovrascrivano.

Per eseguire i test locali: `node --test app.test.cjs statistics.test.cjs vault.test.cjs`.