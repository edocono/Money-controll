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

Su un nuovo dispositivo apri l'app, crea un archivio locale con la stessa password del file remoto e configura lo stesso repository e un token valido. Se viene segnalato un conflitto, scegli la copia online solo dopo aver verificato quale copia vuoi conservare. I backup cifrati richiedono la password con cui sono stati creati e non contengono il token.

L'app conserva modifiche locali cifrate quando non e disponibile la rete. Non sono protette dalla perdita del telefono finche non compare **Salvato su GitHub**. In caso di conflitto nessuna copia viene sostituita automaticamente: esporta un backup prima di scegliere. L'app si blocca quando passa in secondo piano e richiede nuovamente la password.

Prima di usare dati reali, verifica su iPhone l'accesso, il salvataggio online, il blocco, il backup su File, il ripristino e il funzionamento con rete assente. GitHub puo limitare le richieste o risultare temporaneamente non disponibile.