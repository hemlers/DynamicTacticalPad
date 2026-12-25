# Dynamisches Taktikboard bei GitHub und Netlify

Mit dieser Anleitung kommt das Taktikboard ins Internet. Danach hat jeder Trainer einen Link, und alle Tafeln lernen gemeinsam aus den Verschiebungen.

**Du hast die Seite schon und willst nur aktualisieren? Dann reicht Abschnitt 1.**

## 1. Seite aktualisieren

Du bekommst von Claude eine ZIP-Datei. Darin liegen nur die Dateien, die neu sind oder sich geändert haben. Alles andere bei GitHub bleibt, wie es ist.

1. ZIP auf dem Rechner entpacken.
2. Auf github.com das Repository `dynamisches-taktikboard` öffnen, die oberste Ebene, wo `public`, `netlify` und `netlify.toml` untereinander stehen.
3. **Add file** → **Upload files**.
4. Den **Inhalt** des entpackten Ordners (die Ordner `public` und `netlify` und die Datei `ANLEITUNG.md`) zusammen in das Feld ziehen. GitHub ersetzt gleiche Dateien und legt neue dazu.
5. Unten auf **Commit changes**.
6. Netlify baut die Seite von selbst neu. Nach ein bis zwei Minuten haben alle die neue Version. Szenen, Ordner und Gelerntes der Trainer bleiben erhalten.

Zieh alles auf einmal hinein: Jedes „Commit changes“ kostet bei Netlify 15 Credits. Im kostenlosen Plan sind es 300 im Monat. Sind sie aufgebraucht, ist die Seite bis zum nächsten Abrechnungsmonat nicht erreichbar.

**Danach kurz prüfen:** Seite öffnen. Hast du dort noch keine eigene Szene, leg über „+“ eine Testszene an. Nach etwa einer Minute auf ••• tippen und zum Abschnitt „Backup“ scrollen. Steht dort „Zuletzt gesichert heute um …“, funktioniert die Sicherung.

## 2. Was in dem Projekt liegt

| Datei | Wofür |
|---|---|
| `public/index.html` | das Taktikboard selbst |
| `public/sw.js` | damit es nach dem ersten Besuch auch ohne Internet startet |
| `public/manifest.webmanifest` und Symbole | für den Home-Bildschirm am Handy |
| `netlify/functions/gespuer.mjs` | gemeinsames Lernen |
| `netlify/functions/sicherung.mjs` | automatische Sicherung der Szenen |
| `netlify.toml` | sagt Netlify, wo was liegt |
| `package.json` | sagt Netlify, welches Zusatzpaket die Funktionen brauchen |

## 3. Wo die Szenen der Trainer liegen

Jede Szene liegt im Browser des Trainers. Safari löscht solche Daten aber, wenn man eine Seite 7 Tage nicht benutzt. Auf iPhone und iPad gilt das in jedem Browser. Deshalb sichert das Taktikboard alles zusätzlich auf dem Server:

- Das passiert von selbst, etwa eine halbe Minute nach einer Änderung und beim Verlassen der Seite.
- Sind die Daten im Browser weg, holt das Board sie beim nächsten Öffnen zurück. Der Trainer muss nichts tun.
- Gespeichert wird nur verschlüsselt. Der Schlüssel steht in einem Cookie im Browser des Trainers. Du als Betreiber kannst die Szenen nicht lesen.
- Jeder Trainer sieht beim ersten Sichern einen Hinweis und kann es unter ••• → „Automatisch sichern“ ausschalten. Dann wird seine Kopie auf dem Server gelöscht.
- Gelöschte Szenen liegen 30 Tage unter „Zuletzt gelöscht“. Unter „Früheren Stand holen“ gibt es bis zu zwölf ältere Stände, höchstens einen pro Tag.

Verloren geht etwas nur noch, wenn ein Trainer es selbst löscht oder in den Browser-Einstellungen alle Website-Daten samt Cookies entfernt. Dagegen hilft ein Backup unter ••• → „Backup herunterladen“.

Sag den Trainern einmal, dass ihre Szenen verschlüsselt auf dem Server deiner Seite liegen, vor allem wenn Namen von Spielern darin stehen. Willst du das nicht, lass `sicherung.mjs` weg. Das Board läuft dann wie vorher.

## 4. Link an die Trainer geben

Den Link per WhatsApp oder E-Mail schicken. Jeder Trainer

- öffnet das Board im Browser, am besten am Laptop oder Tablet, und baut seine Szenen über „+“,
- legt es sich am Handy auf den Home-Bildschirm (in Safari: Teilen → „Zum Home-Bildschirm“). Dort startet es wie eine App,
- kann es nach dem ersten Öffnen auch ohne Internet benutzen, zum Beispiel am Platz.

Gemeinsames Lernen: Verschiebt ein Trainer einen Spieler, schickt sein Board nur Zahlen pro Rolle und Situation an den gemeinsamen Speicher, keine Szenen, Namen oder Texte. Eigene Korrekturen zählen immer mehr als die der anderen. Unter **Bearbeiten → ••• → Gelerntes ansehen** kann jeder „Mit allen Trainern lernen“ ausschalten.

## 5. Gemeinsames Gelerntes verwalten (nur du)

Dafür brauchst du den Admin-Schlüssel, den du bei Netlify unter **Project configuration → Environment variables** als `ADMIN_SCHLUESSEL` angelegt hast. Diese Adressen im Browser öffnen und `DEIN-LINK` und `DEIN-SCHLUESSEL` ersetzen:

| Was | Adresse |
|---|---|
| Stand ansehen | `https://DEIN-LINK/api/gespuer?aktion=stand&schluessel=DEIN-SCHLUESSEL` |
| Sicherung anlegen | `https://DEIN-LINK/api/gespuer?aktion=sichern&schluessel=DEIN-SCHLUESSEL` |
| Sicherungen auflisten | `https://DEIN-LINK/api/gespuer?aktion=sicherungen&schluessel=DEIN-SCHLUESSEL` |
| Alles leeren (vorher automatisch gesichert) | `https://DEIN-LINK/api/gespuer?aktion=leeren&schluessel=DEIN-SCHLUESSEL` |
| Letzte Sicherung zurückholen | `https://DEIN-LINK/api/gespuer?aktion=zurueck&schluessel=DEIN-SCHLUESSEL` |
| Bestimmte Sicherung zurückholen | `…?aktion=zurueck&name=sicherung/2026-11-19T12-00-00&schluessel=DEIN-SCHLUESSEL` |

Trainer können das gemeinsam Gelernte nicht löschen.

## 6. Schutz und Grenzen

- Eine einzelne Korrektur über 15 m wird verworfen, und eine Tafel zählt pro Situation höchstens 50 Korrekturen. So kann niemand allein das Gelernte verbiegen.
- Wer den Link hat, kann das Board nutzen und mitlernen. Gib ihn nur an Trainer weiter, denen du vertraust. Suchmaschinen nehmen die Seite nicht auf.
- Die Sicherung verbraucht kaum Credits: 1.000 Sicherungen kosten weniger als einen.

## 7. Wenn etwas nicht klappt

- **Unter „Backup“ steht auch nach ein paar Minuten kein „Zuletzt gesichert“, oder „Automatisch sichern“ fehlt ganz:** Liegt `sicherung.mjs` bei GitHub im Ordner `netlify/functions`, direkt neben `gespuer.mjs`? Wenn ja, in Netlify unter **Logs → Functions** auf `sicherung` gehen und die Meldungen dort an Claude geben. Bis das geklärt ist, läuft das Board normal weiter, nur ohne Sicherung.
- **„Der gemeinsame Speicher ist gerade nicht erreichbar“:** dort nachsehen, ob `gespuer` steht.
- **Deploy schlägt fehl:** unter **Deploys** den roten Eintrag öffnen und den Text an Claude geben.
- **Admin-Adresse sagt „Kein Zugriff“:** Schlüssel prüfen und nach dem Setzen neu deployen.

## 8. Ganz neu einrichten

Nur nötig, wenn es die Seite noch nicht gibt.

1. Auf github.com ein Konto anlegen, **+** → **New repository**, Name `dynamisches-taktikboard`, Sichtbarkeit **Private**, **Create repository**. Dann **uploading an existing file** und den Inhalt des vollständigen Projektordners hineinziehen (`public`, `netlify`, `netlify.toml`, `package.json`, `ANLEITUNG.md`). **Commit changes**.
2. Auf netlify.com mit **Sign up with GitHub** anmelden. **Add new project** → **Import an existing project** → **GitHub** → das Repository auswählen → **Deploy**. Die Einstellungen liest Netlify aus `netlify.toml`.
3. Unter **Project configuration** → **Change project name** einen schöneren Namen vergeben.
4. Unter **Project configuration** → **Environment variables** → **Add a variable**: Key `ADMIN_SCHLUESSEL`, Value ein eigenes Passwort. Danach **Deploys** → **Trigger deploy** → **Deploy project**.
