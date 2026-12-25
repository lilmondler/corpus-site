/* Corpus terrain (démo). Tout reste sur l'appareil : IndexedDB, aucun envoi réseau.
   Le « paquet » exporté (ZIP : paquet.json + fichiers/) est le format que la plateforme importera. */
'use strict';
(function () {
  var VERSION = '0.1.2-demo';
  /* Chrome refuse une valeur IndexedDB de plus de 127 Mo environ : la limite reste en dessous. */
  var MAX_FILE = 120 * 1024 * 1024;

  /* ------------------------------------------------------------------ langues */
  var T = {
    fr: {
      demo: 'Démo.', demoText: 'Rien n’est envoyé\u00a0: tout reste sur ce téléphone. Utilisez des données fictives.',
      study: 'Étude', studyNone: 'Choisir l’étude', change: 'Modifier',
      note: 'Note', noteD: 'Observation, interprétation, réflexivité', photo: 'Photo', photoD: 'Lieux, objets, affiches',
      audio: 'Audio', audioD: 'Fichier du dictaphone', doc: 'Document', docD: 'Consentement signé, papier',
      onPhone: 'Sur ce téléphone', toTransfer: 'à transférer', total: 'au total', all: 'Tout voir', none: 'Rien pour l’instant. Commencez par une note.',
      prepare: 'Préparer le paquet pour Corpus', back: 'Retour', save: 'Enregistrer', saveNext: 'Enregistrer et continuer', saved: 'Enregistré sur ce téléphone',
      kind: 'Nature de la note', observation: 'Observation', interpretation: 'Interprétation', reflexivite: 'Réflexivité',
      text: 'Texte', textPh: 'Ce que vous voyez, entendez, comprenez…', link: 'Rattacher à', linkPh: 'INT-005, P-006…',
      linkHint: 'Code de l’entretien ou de la personne. Jamais de nom.', place: 'Lieu, en mots', placePh: 'Café près de la gare',
      placeHint: 'Pas de coordonnées GPS\u00a0: elles pourraient désigner un domicile.',
      takePhoto: 'Prendre ou choisir des photos', people: 'Des personnes sont-elles reconnaissables\u00a0?', yes: 'Oui', no: 'Non', unknown: 'À vérifier',
      peopleHint: 'Si oui, la photo ne sera ni exportée dans les annexes ni publiée sans accord ou floutage.',
      caption: 'Légende', captionPh: 'Ce que montre la photo', gps: 'Les coordonnées GPS et le modèle de l’appareil sont retirés de la photo.',
      chooseAudio: 'Choisir un fichier audio', audioHint: 'Enregistrez avec le dictaphone du téléphone, puis choisissez le fichier ici. Le fichier est repris tel quel, avec son nom\u00a0: renommez-le d’abord s’il contient un nom ou une adresse.',
      takeDoc: 'Photographier le document', docType: 'Type de document', dConsent: 'Consentement signé', dNotice: 'Notice d’information', dOther: 'Autre document',
      needText: 'Écrivez quelques mots avant d’enregistrer.', needFile: 'Choisissez d’abord un fichier.', badImage: 'Image illisible. Essayez un autre fichier.', wait: 'Préparation des photos…', tooBig: 'Fichier trop lourd pour la démo (120\u00a0Mo au plus).', error: 'Enregistrement impossible. Le stockage du téléphone est peut-être plein.',
      items: 'Éléments', exported: 'transféré', pending: 'à transférer', del: 'Supprimer', delQ: 'Supprimer cet élément de ce téléphone\u00a0?',
      created: 'Créé le', state: 'État', file: 'Fichier', hash: 'Empreinte', edit: 'Enregistrer les modifications',
      exportT: 'Paquet pour Corpus', exportLead: 'Un fichier ZIP avec vos notes, photos et documents, leurs empreintes et un sommaire lisible. C’est ce fichier que la plateforme importera.',
      exportWhat: 'Contenu', exportNew: 'Nouveaux éléments', exportAll: 'Tous les éléments',
      build: 'Créer le paquet', building: 'Préparation…', share: 'Partager le paquet', download: 'Télécharger le paquet',
      ready: 'Paquet prêt', readyHint: 'Envoyez-le sur votre ordinateur (AirDrop, câble, votre espace de fichiers). Évitez les messageries grand public pour des données réelles.',
      purge: 'Supprimer du téléphone ce qui a été transféré', purgeQ: 'Supprimer de ce téléphone les éléments déjà transférés\u00a0? Vérifiez d’abord que le paquet est bien arrivé.',
      purged: 'Éléments transférés supprimés', nothing: 'Rien à transférer pour l’instant.',
      settings: 'Réglages', studyCode: 'Code de l’étude', studyCodePh: 'MIGR-26-FR', studyTitle: 'Titre court', studyTitlePh: 'Migration de travail',
      device: 'Nom de cet appareil', devicePh: 'Téléphone de S.', lang: 'Langue', storage: 'Stockage', used: 'utilisés', persistOn: 'Stockage protégé contre le nettoyage automatique.',
      persistOff: 'Le navigateur peut effacer ces données s’il manque de place\u00a0; sur iPhone, Safari les efface aussi après sept jours sans utilisation si l’application n’est pas installée. Installez l’application et exportez souvent.',
      wipe: 'Tout effacer sur ce téléphone', wipeQ: 'Effacer TOUTES les notes, photos et fichiers de cette démo sur ce téléphone\u00a0? C’est définitif.', wiped: 'Tout a été effacé',
      install: 'Installer sur l’écran d’accueil', installBtn: 'Installer', installed: 'L’application est installée.',
      iosSteps: ['Ouvrez cette page dans Safari.', 'Touchez le bouton Partager.', 'Choisissez «\u00a0Sur l’écran d’accueil\u00a0».'],
      iosNote: 'Sur iPhone, l’application installée garde ses données à part de Safari\u00a0: installez-la d’abord, saisissez ensuite.',
      androidSteps: ['Ouvrez le menu du navigateur (les trois points).', 'Choisissez «\u00a0Installer l’application\u00a0» ou «\u00a0Ajouter à l’écran d’accueil\u00a0».'],
      offline: 'Fonctionne sans réseau', guide: 'Mode d’emploi', about: 'Version', types: {note: 'Note', photo: 'Photo', audio: 'Audio', document: 'Document'},
      tags: {note: 'NOTE', photo: 'PHOTO', audio: 'AUDIO', document: 'DOC'}
    },
    en: {
      demo: 'Demo.', demoText: 'Nothing is sent: everything stays on this phone. Use fictional data.',
      study: 'Study', studyNone: 'Choose the study', change: 'Edit',
      note: 'Note', noteD: 'Observation, interpretation, reflexivity', photo: 'Photo', photoD: 'Places, objects, posters',
      audio: 'Audio', audioD: 'File from the voice recorder', doc: 'Document', docD: 'Signed consent, paper',
      onPhone: 'On this phone', toTransfer: 'to transfer', total: 'in total', all: 'See all', none: 'Nothing yet. Start with a note.',
      prepare: 'Prepare the package for Corpus', back: 'Back', save: 'Save', saveNext: 'Save and continue', saved: 'Saved on this phone',
      kind: 'Kind of note', observation: 'Observation', interpretation: 'Interpretation', reflexivite: 'Reflexivity',
      text: 'Text', textPh: 'What you see, hear, understand…', link: 'Attach to', linkPh: 'INT-005, P-006…',
      linkHint: 'Interview or participant code. Never a name.', place: 'Place, in words', placePh: 'Café near the station',
      placeHint: 'No GPS coordinates: they could point to someone’s home.',
      takePhoto: 'Take or choose photos', people: 'Are people recognisable?', yes: 'Yes', no: 'No', unknown: 'To check',
      peopleHint: 'If so, the photo will not go into appendices or be published without consent or blurring.',
      caption: 'Caption', captionPh: 'What the photo shows', gps: 'GPS coordinates and the device model are removed from the photo.',
      chooseAudio: 'Choose an audio file', audioHint: 'Record with the phone’s voice recorder, then choose the file here. The file is kept as is, including its name: rename it first if it contains a name or an address.',
      takeDoc: 'Photograph the document', docType: 'Type of document', dConsent: 'Signed consent', dNotice: 'Information notice', dOther: 'Other document',
      needText: 'Write a few words before saving.', needFile: 'Choose a file first.', badImage: 'This image cannot be read. Try another file.', wait: 'Preparing the photos…', tooBig: 'File too large for the demo (120 MB at most).', error: 'Could not save. The phone’s storage may be full.',
      items: 'Items', exported: 'transferred', pending: 'to transfer', del: 'Delete', delQ: 'Delete this item from this phone?',
      created: 'Created', state: 'Status', file: 'File', hash: 'Fingerprint', edit: 'Save changes',
      exportT: 'Package for Corpus', exportLead: 'A ZIP file with your notes, photos and documents, their fingerprints and a readable summary. This is the file the platform will import.',
      exportWhat: 'Contents', exportNew: 'New items', exportAll: 'All items',
      build: 'Create the package', building: 'Preparing…', share: 'Share the package', download: 'Download the package',
      ready: 'Package ready', readyHint: 'Send it to your computer (AirDrop, cable, your file space). Avoid consumer messaging apps for real data.',
      purge: 'Delete transferred items from the phone', purgeQ: 'Delete already transferred items from this phone? Check first that the package has arrived.',
      purged: 'Transferred items deleted', nothing: 'Nothing to transfer yet.',
      settings: 'Settings', studyCode: 'Study code', studyCodePh: 'MIGR-26-FR', studyTitle: 'Short title', studyTitlePh: 'Labour migration',
      device: 'Name of this device', devicePh: 'S.’s phone', lang: 'Language', storage: 'Storage', used: 'used', persistOn: 'Storage is protected from automatic clean-up.',
      persistOff: 'The browser may erase this data if space runs low; on iPhone, Safari also erases it after seven days without use unless the app is installed. Install the app and export often.',
      wipe: 'Erase everything on this phone', wipeQ: 'Erase ALL notes, photos and files of this demo on this phone? This cannot be undone.', wiped: 'Everything has been erased',
      install: 'Install on the home screen', installBtn: 'Install', installed: 'The app is installed.',
      iosSteps: ['Open this page in Safari.', 'Tap the Share button.', 'Choose “Add to Home Screen”.'],
      iosNote: 'On iPhone, the installed app keeps its data separate from Safari: install it first, then start entering data.',
      androidSteps: ['Open the browser menu (the three dots).', 'Choose “Install app” or “Add to Home screen”.'],
      offline: 'Works without a network', guide: 'How to use it', about: 'Version', types: {note: 'Note', photo: 'Photo', audio: 'Audio', document: 'Document'},
      tags: {note: 'NOTE', photo: 'PHOTO', audio: 'AUDIO', document: 'DOC'}
    },
    ru: {
      demo: 'Демо.', demoText: 'Ничего не отправляется: всё остаётся на этом телефоне. Используйте вымышленные данные.',
      study: 'Исследование', studyNone: 'Выбрать исследование', change: 'Изменить',
      note: 'Заметка', noteD: 'Наблюдение, интерпретация, рефлексия', photo: 'Фото', photoD: 'Места, предметы, объявления',
      audio: 'Аудио', audioD: 'Файл с диктофона', doc: 'Документ', docD: 'Подписанное согласие, бумага',
      onPhone: 'На этом телефоне', toTransfer: 'к переносу', total: 'всего', all: 'Все', none: 'Пока пусто. Начните с заметки.',
      prepare: 'Собрать пакет для Corpus', back: 'Назад', save: 'Сохранить', saveNext: 'Сохранить и продолжить', saved: 'Сохранено на телефоне',
      kind: 'Вид заметки', observation: 'Наблюдение', interpretation: 'Интерпретация', reflexivite: 'Рефлексия',
      text: 'Текст', textPh: 'Что вы видите, слышите, понимаете…', link: 'Привязать к', linkPh: 'INT-005, P-006…',
      linkHint: 'Шифр интервью или участника, не имя.', place: 'Место, словами', placePh: 'Кафе у вокзала',
      placeHint: 'Без координат GPS: они могут указать на чей-то дом.',
      takePhoto: 'Снять или выбрать фото', people: 'Есть ли узнаваемые люди?', yes: 'Да', no: 'Нет', unknown: 'Проверить',
      peopleHint: 'Если да, фото не попадёт в приложения и публикации без согласия или размытия.',
      caption: 'Подпись', captionPh: 'Что на фото', gps: 'Координаты GPS и модель телефона удаляются из фото.',
      chooseAudio: 'Выбрать аудиофайл', audioHint: 'Запишите на диктофон телефона, потом выберите файл здесь. Файл берётся как есть, вместе с именем: заранее переименуйте его, если в имени есть фамилия или адрес.',
      takeDoc: 'Сфотографировать документ', docType: 'Тип документа', dConsent: 'Подписанное согласие', dNotice: 'Информационный лист', dOther: 'Другой документ',
      needText: 'Напишите хотя бы пару слов.', needFile: 'Сначала выберите файл.', badImage: 'Не удалось прочитать изображение. Попробуйте другой файл.', wait: 'Готовлю фото…', tooBig: 'Файл слишком большой для демо (не больше 120 МБ).', error: 'Не удалось сохранить. Возможно, на телефоне не осталось места.',
      items: 'Материалы', exported: 'перенесено', pending: 'к переносу', del: 'Удалить', delQ: 'Удалить этот материал с телефона?',
      created: 'Создано', state: 'Статус', file: 'Файл', hash: 'Отпечаток', edit: 'Сохранить изменения',
      exportT: 'Пакет для Corpus', exportLead: 'ZIP-файл с заметками, фото и документами, их отпечатками и читаемым оглавлением. Именно такой файл будет импортировать платформа.',
      exportWhat: 'Состав', exportNew: 'Только новое', exportAll: 'Все материалы',
      build: 'Создать пакет', building: 'Готовлю…', share: 'Поделиться пакетом', download: 'Скачать пакет',
      ready: 'Пакет готов', readyHint: 'Передайте его на компьютер (AirDrop, кабель, ваше файловое хранилище). Для реальных данных не используйте обычные мессенджеры.',
      purge: 'Удалить с телефона перенесённое', purgeQ: 'Удалить с телефона уже перенесённые материалы? Сначала убедитесь, что пакет дошёл.',
      purged: 'Перенесённое удалено', nothing: 'Пока нечего переносить.',
      settings: 'Настройки', studyCode: 'Шифр исследования', studyCodePh: 'MIGR-26-FR', studyTitle: 'Короткое название', studyTitlePh: 'Трудовая миграция',
      device: 'Имя этого устройства', devicePh: 'Телефон С.', lang: 'Язык', storage: 'Хранилище', used: 'занято', persistOn: 'Хранилище защищено от автоочистки.',
      persistOff: 'Браузер может стереть данные, если не хватит места; на iPhone Safari стирает их и после семи дней без использования, если приложение не установлено. Установите приложение и чаще выгружайте пакет.',
      wipe: 'Стереть всё на этом телефоне', wipeQ: 'Стереть ВСЕ заметки, фото и файлы этого демо на телефоне? Это необратимо.', wiped: 'Всё стёрто',
      install: 'Установить на домашний экран', installBtn: 'Установить', installed: 'Приложение установлено.',
      iosSteps: ['Откройте эту страницу в Safari.', 'Нажмите кнопку «Поделиться».', 'Выберите «На экран “Домой”».'],
      iosNote: 'На iPhone у установленного приложения своё хранилище, отдельное от Safari: сначала установите его, потом вносите данные.',
      androidSteps: ['Откройте меню браузера (три точки).', 'Выберите «Установить приложение» или «Добавить на главный экран».'],
      offline: 'Работает без сети', guide: 'Как пользоваться', about: 'Версия', types: {note: 'Заметка', photo: 'Фото', audio: 'Аудио', document: 'Документ'},
      tags: {note: 'ЗАМ', photo: 'ФОТО', audio: 'АУДИО', document: 'ДОК'}
    }
  };
  function getLS(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function setLS(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage refusé : la démo continue */ } }
  function delLS(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } }
  var lang = getLS('ct-lang', '') || ((navigator.language || 'fr').slice(0, 2));
  if (!T[lang]) lang = 'fr';
  function t(k) { return T[lang][k] !== undefined ? T[lang][k] : T.fr[k]; }

  /* ------------------------------------------------------------------ outils */
  function h(tag, attrs) {
    var e = document.createElement(tag), k, i;
    for (k in (attrs || {})) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    for (i = 2; i < arguments.length; i++) append(e, arguments[i]);
    return e;
  }
  function append(e, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(e, x); }); return; }
    e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  var GUIDE = {fr: '../mobile/', en: '../en/mobile/', ru: '../ru/mobile/'};
  function guideLink() { return h('a', {class: 'link guide', href: GUIDE[lang] || GUIDE.fr, text: t('guide')}); }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(paths) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) { var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }
  var ICONS = {
    note: ['M5 4h10l4 4v12H5z', 'M9 10h6', 'M9 14h6'],
    photo: ['M4 8h3l2-3h6l2 3h3v11H4z', 'M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
    audio: ['M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z', 'M6 12a6 6 0 0 0 12 0', 'M12 18v3'],
    document: ['M7 3h7l4 4v14H7z', 'M14 3v4h4', 'M10 13l2 2 3-4']
  };
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var x = Array.prototype.map.call(b, function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
    return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (n) { return ('0' + n.toString(16)).slice(-2); }).join(''); }
  function sha256(buf) { return crypto.subtle.digest('SHA-256', buf).then(hex); }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(lang, {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}); }
    catch (e) { return iso; }
  }
  function fmtSize(n) {
    var u = lang === 'ru' ? ['Б', 'КБ', 'МБ', 'ГБ'] : (lang === 'fr' ? ['o', 'ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB']);
    var i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; }
    var s = (i === 0 ? String(n) : n.toFixed(n < 10 ? 1 : 0)); if (lang !== 'en') s = s.replace('.', ',');
    return s + '\u00a0' + u[i];
  }
  var toastTimer = null;
  function toast(msg) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var el = h('div', {class: 'toast', role: 'status', text: msg}); document.body.appendChild(el);
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.remove(); }, 1800);
  }

  /* ------------------------------------------------------------------ base locale */
  var dbPromise = null;
  function db() {
    if (!dbPromise) dbPromise = new Promise(function (res, rej) {
      var r = indexedDB.open('corpus-terrain', 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        d.createObjectStore('items', {keyPath: 'id'});
        d.createObjectStore('files', {keyPath: 'id'});
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbPromise;
  }
  function run(stores, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(stores, mode), out;
        tx.oncomplete = function () { res(out ? out.result : undefined); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
        out = fn(tx);
      });
    });
  }
  function allItems() {
    return run(['items'], 'readonly', function (tx) { return tx.objectStore('items').getAll(); })
      .then(function (xs) { return xs.sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }); });
  }
  function getItem(id) { return run(['items'], 'readonly', function (tx) { return tx.objectStore('items').get(id); }); }
  function getFile(id) { return run(['files'], 'readonly', function (tx) { return tx.objectStore('files').get(id); }); }
  function putItem(item, file) {
    return run(['items', 'files'], 'readwrite', function (tx) {
      tx.objectStore('items').put(item);
      if (file) tx.objectStore('files').put({id: item.id, mime: file.mime, buf: file.buf});
    });
  }
  function delItem(id) {
    return run(['items', 'files'], 'readwrite', function (tx) { tx.objectStore('items').delete(id); tx.objectStore('files').delete(id); });
  }
  function wipeAll() {
    return run(['items', 'files'], 'readwrite', function (tx) { tx.objectStore('items').clear(); tx.objectStore('files').clear(); });
  }
  function askPersist() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); }

  /* ------------------------------------------------------------------ images : réencodage (retire EXIF/GPS) */
  function readAs(file, how) {
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
      if (how === 'url') r.readAsDataURL(file); else r.readAsArrayBuffer(file);
    });
  }
  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, {imageOrientation: 'from-image'}).catch(function () { return viaImg(file); });
    }
    return viaImg(file);
  }
  function viaImg(file) {
    return readAs(file, 'url').then(function (url) {
      return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('image')); }; im.src = url; });
    });
  }
  function draw(src, maxSide) {
    var w = src.width, hh = src.height, k = Math.min(1, maxSide / Math.max(w, hh));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
    var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function canvasBuf(c, q) {
    return new Promise(function (res, rej) {
      c.toBlob(function (b) { if (!b) { rej(new Error('jpeg')); return; } readAs(b).then(res, rej); }, 'image/jpeg', q);
    });
  }
  function processImage(file) {
    return decode(file).then(function (src) {
      var big = draw(src, 2560), small = draw(src, 360);
      var thumb = small.toDataURL('image/jpeg', 0.7);
      return canvasBuf(big, 0.88).then(function (buf) {
        var w = big.width, hh = big.height;
        if (src.close) src.close();
        big.width = big.height = small.width = small.height = 0;
        return {buf: buf, width: w, height: hh, mime: 'image/jpeg', thumb: thumb};
      });
    });
  }

  /* ------------------------------------------------------------------ ZIP (sans compression) */
  var CRC = (function () {
    var tb = new Uint32Array(256), n, c, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); tb[n] = c >>> 0; }
    return tb;
  })();
  function crc32(u8) { var c = 0xFFFFFFFF, i; for (i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function dosTime(d) {
    return {time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
            date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()};
  }
  function zip(entries) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, csize = 0, now = dosTime(new Date());
    entries.forEach(function (e) {
      var name = enc.encode(e.name), data = e.data, crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, now.time, true); lh.setUint16(12, now.date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, now.time, true); ch.setUint16(14, now.date, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, name); csize += 46 + name.length;
      offset += 30 + name.length + data.length;
    });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), {type: 'application/zip'});
  }

  /* ------------------------------------------------------------------ paquet */
  var EXT = {'image/jpeg': 'jpg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav',
             'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/3gpp': '3gp', 'audio/amr': 'amr', 'video/mp4': 'mp4'};
  function extOf(item) {
    if (EXT[item.file.mime]) return EXT[item.file.mime];
    var m = /\.([A-Za-z0-9]{1,5})$/.exec(item.file.name || ''); return m ? m[1].toLowerCase() : 'bin';
  }
  function study() { return {code: getLS('ct-study-code', ''), title: getLS('ct-study-title', '')}; }
  function buildPackage(onlyNew) {
    var enc = new TextEncoder();
    return allItems().then(function (items) {
      var chosen = items.filter(function (i) { return !onlyNew || !i.exported_at; }).reverse();
      if (!chosen.length) return null;
      var entries = [], listed = [], md = [], chain = Promise.resolve();
      chosen.forEach(function (it) {
        chain = chain.then(function () {
          var rec = {id: it.id, type: it.type, created_at: it.created_at, link: it.link || '', place: it.place || ''};
          if (it.type === 'note') { rec.kind = it.kind; rec.text = it.text; }
          if (it.type === 'photo') { rec.caption = it.caption || ''; rec.people = it.people; }
          if (it.type === 'audio') { rec.caption = it.caption || ''; }
          if (it.type === 'document') { rec.doc_type = it.doc_type; rec.caption = it.caption || ''; }
          md.push('## ' + T[lang].types[it.type] + ' · ' + it.created_at + (it.link ? ' · ' + it.link : ''));
          if (it.place) md.push('Lieu\u00a0: ' + it.place);
          if (it.type === 'note') md.push('(' + t(it.kind) + ')', '', it.text);
          if (it.caption) md.push(it.caption);
          if (!it.file) { listed.push(rec); md.push(''); return null; }
          return getFile(it.id).then(function (f) {
            var path = 'fichiers/' + it.id + '.' + extOf(it);
            entries.push({name: path, data: new Uint8Array(f.buf)});
            rec.file = {path: path, name: it.file.name, mime: it.file.mime, size: it.file.size, sha256: it.file.sha256, captured_at: it.file.captured_at || null};
            if (it.file.width) { rec.file.width = it.file.width; rec.file.height = it.file.height; }
            listed.push(rec); md.push(path + ' · sha256 ' + it.file.sha256, '');
          });
        });
      });
      return chain.then(function () {
        var created = new Date().toISOString();
        var doc = {format: 'corpus-terrain', version: 1, app: VERSION, created_at: created, lang: lang,
                   device: getLS('ct-device', ''), study: study(), count: listed.length, items: listed};
        var readme = 'Corpus terrain — paquet de terrain (démo)\n\n' +
          'paquet.json\u00a0: notes et description de chaque élément (format «\u00a0corpus-terrain\u00a0», version 1).\n' +
          'fichiers/\u00a0: photos, documents et fichiers audio\u00a0; leur empreinte SHA-256 figure dans paquet.json.\n' +
          'sommaire.md\u00a0: le même contenu, lisible sans logiciel.\n\n' +
          'Les photos ont été réencodées sur le téléphone\u00a0: ni coordonnées GPS ni modèle d’appareil.\n';
        var head = '# Corpus terrain · ' + (doc.study.code || '—') + ' · ' + created + '\n\n';
        entries.unshift({name: 'paquet.json', data: enc.encode(JSON.stringify(doc, null, 2))},
                        {name: 'sommaire.md', data: enc.encode(head + md.join('\n') + '\n')},
                        {name: 'LISEZMOI.txt', data: enc.encode(readme)});
        var stamp = created.slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
        var name = 'corpus-terrain-' + (doc.study.code || 'paquet').replace(/[^A-Za-z0-9_-]+/g, '-') + '-' + stamp + '.zip';
        return {blob: zip(entries), name: name, ids: chosen.map(function (i) { return i.id; }), count: listed.length, at: created};
      });
    });
  }
  function markExported(ids, at) {
    return run(['items'], 'readwrite', function (tx) {
      var st = tx.objectStore('items');
      ids.forEach(function (id) { var r = st.get(id); r.onsuccess = function () { if (r.result) { r.result.exported_at = at; st.put(r.result); } }; });
    });
  }

  /* ------------------------------------------------------------------ écrans */
  var root = document.getElementById('app');
  var deferredInstall = null;
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }

  function shell(opts, content) {
    document.documentElement.lang = lang;
    root.textContent = '';
    var left = opts.back
      ? h('a', {class: 'iconbtn back', href: opts.back, 'aria-label': t('back')}, '←\u00a0' + t('back'))
      : h('a', {class: 'logo', href: '#/'}, 'Corpus', h('b', null, '.'), h('small', null, 'terrain'));
    var right = opts.back ? null : h('a', {class: 'iconbtn', href: '#/reglages'}, t('settings'));
    root.appendChild(h('header', {class: 'top'}, left, right));
    if (opts.demo) root.appendChild(h('p', {class: 'demo'}, h('strong', null, t('demo')), ' ' + t('demoText')));
    root.appendChild(h('main', null, content));
    window.scrollTo(0, 0);
  }
  function seg(name, options, value, label) {
    return h('div', {class: 'seg', role: 'radiogroup', 'aria-label': label}, options.map(function (o) {
      return h('label', null, h('input', {type: 'radio', name: name, value: o[0], checked: o[0] === value}), h('span', null, o[1]));
    }));
  }
  function field(label, input, hint) { return h('label', null, label, input, hint ? h('span', {class: 'hint', text: hint}) : null); }
  function linkField(value) {
    var codes = []; try { codes = JSON.parse(getLS('ct-links', '[]')); } catch (e) { codes = []; }
    var dl = h('datalist', {id: 'links'}, codes.map(function (c) { return h('option', {value: c}); }));
    return [field(t('link'), h('input', {type: 'text', name: 'link', list: 'links', value: value || '', placeholder: t('linkPh'), autocapitalize: 'characters', autocomplete: 'off'}), t('linkHint')), dl];
  }
  function rememberLink(v) {
    if (!v) return; var codes = [];
    try { codes = JSON.parse(getLS('ct-links', '[]')); } catch (e) { codes = []; }
    codes = [v].concat(codes.filter(function (c) { return c !== v; })).slice(0, 12);
    setLS('ct-links', JSON.stringify(codes)); setLS('ct-last-link', JSON.stringify({v: v, at: Date.now()}));
  }
  function lastLink() {
    try { var l = JSON.parse(getLS('ct-last-link', 'null')); return l && Date.now() - l.at < 3 * 3600 * 1000 ? l.v : ''; } catch (e) { return ''; }
  }
  function val(form, name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
  function itemTitle(it) {
    if (it.type === 'note') return it.text.replace(/\s+/g, ' ').slice(0, 80);
    return it.caption || (it.type === 'document' ? t({consent: 'dConsent', notice: 'dNotice', other: 'dOther'}[it.doc_type] || 'dOther') : (it.file && it.file.name) || T[lang].types[it.type]);
  }
  function row(it) {
    var lead = it.thumb ? h('img', {class: 'thumb', src: it.thumb, alt: ''}) : h('span', {class: 'tag', text: T[lang].tags[it.type]});
    return h('li', null, h('a', {class: 'row', href: '#/element/' + it.id}, lead,
      h('span', {class: 'body'}, h('span', {class: 'l1', text: itemTitle(it)}),
        h('span', {class: 'l2', text: fmtDate(it.created_at) + (it.link ? ' · ' + it.link : '')})),
      h('span', {class: 'dot' + (it.exported_at ? ' done' : ''), role: 'img', 'aria-label': it.exported_at ? t('exported') : t('pending'), title: it.exported_at ? t('exported') : t('pending')})));
  }

  function home() {
    allItems().then(function (items) {
      var s = study(), pending = items.filter(function (i) { return !i.exported_at; }).length;
      function big(type, href, title, desc) {
        return h('a', {class: 'big', href: href}, icon(ICONS[type]), h('span', {class: 'tx'}, h('span', {class: 't', text: title}), h('span', {class: 'd', text: desc})));
      }
      var content = [
        h('a', {class: 'study', href: '#/reglages'},
          h('span', null, h('span', {class: 'code', text: s.code || t('study')}), h('span', {class: 'name', text: s.title || t('studyNone')})),
          h('span', {class: 'chev', text: t('change') + ' ›'})),
        h('div', {class: 'grid'},
          big('note', '#/note', t('note'), t('noteD')), big('photo', '#/photo', t('photo'), t('photoD')),
          big('audio', '#/audio', t('audio'), t('audioD')), big('document', '#/document', t('doc'), t('docD'))),
        h('section', {class: 'sect'},
          h('div', {class: 'sect-h'}, h('h2', null, t('onPhone')), h('span', {class: 'count', text: items.length + ' ' + t('total') + ' · ' + pending + ' ' + t('toTransfer')})),
          items.length ? h('ul', {class: 'list'}, items.slice(0, 5).map(row)) : h('p', {class: 'empty', text: t('none')}),
          items.length > 5 ? h('a', {class: 'link', href: '#/elements', text: t('all') + ' (' + items.length + ')'}) : null),
        h('a', {class: 'btn' + (items.length ? '' : ' sec'), href: '#/paquet', text: t('prepare')}),
        standalone() ? null : installCard()
      ];
      shell({demo: true}, content);
      root.appendChild(guideLink());
      root.appendChild(h('p', {class: 'foot', text: t('offline') + ' · ' + t('about') + ' ' + VERSION}));
    });
  }
  function installCard() {
    var btn = deferredInstall ? h('button', {class: 'btn sec', type: 'button', onclick: function () {
      deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; route(); });
    }}, t('installBtn')) : null;
    var steps = isIOS() ? t('iosSteps') : t('androidSteps');
    return h('section', {class: 'card'}, h('h2', null, t('install')), btn,
      btn ? null : h('ol', {class: 'steps'}, steps.map(function (s) { return h('li', null, s); })),
      isIOS() ? h('p', {class: 'note', text: t('iosNote')}) : null);
  }

  function noteForm() {
    var draft = {}; try { draft = JSON.parse(getLS('ct-draft', '{}')) || {}; } catch (e) { draft = {}; }
    var ta = h('textarea', {name: 'text', placeholder: t('textPh'), required: true}); ta.value = draft.text || '';
    var form = h('form', {novalidate: true},
      h('h1', {class: 'h1', text: t('note')}),
      h('div', {class: 'lab'}, t('kind'), seg('kind', [['observation', t('observation')], ['interpretation', t('interpretation')], ['reflexivite', t('reflexivite')]], draft.kind || 'observation', t('kind'))),
      field(t('text'), ta),
      linkField(draft.link || lastLink()),
      field(t('place'), h('input', {type: 'text', name: 'place', value: draft.place || '', placeholder: t('placePh'), autocomplete: 'off'}), t('placeHint')),
      h('div', {class: 'btns'},
        h('button', {class: 'btn', type: 'submit', name: 'go', value: 'home'}, t('save')),
        h('button', {class: 'btn sec', type: 'submit', name: 'go', value: 'next'}, t('saveNext'))));
    var saving = false;
    function keep() { setLS('ct-draft', JSON.stringify({text: ta.value, kind: val(form, 'kind'), link: val(form, 'link'), place: val(form, 'place')})); }
    form.addEventListener('input', keep);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var next = ev.submitter && ev.submitter.value === 'next';
      if (saving) return;
      if (!ta.value.trim()) { toast(t('needText')); ta.focus(); return; }
      saving = true;
      var it = {id: uuid(), type: 'note', created_at: new Date().toISOString(), kind: val(form, 'kind') || 'observation', text: ta.value.trim(),
                link: val(form, 'link'), place: val(form, 'place'), exported_at: null};
      putItem(it).then(function () {
        askPersist(); rememberLink(it.link); toast(t('saved'));
        if (next) { setLS('ct-draft', JSON.stringify({kind: it.kind, link: it.link, place: it.place, text: ''})); ta.value = ''; ta.focus(); saving = false; }
        else { setLS('ct-draft', '{}'); location.hash = '#/'; }
      }).catch(function (e) { saving = false; fail(e); });
    });
    shell({back: '#/'}, form);
  }

  function fileButton(label, attrs, onfiles) {
    var input = h('input', Object.assign({type: 'file', 'aria-label': label}, attrs));
    input.addEventListener('change', function () { var files = Array.prototype.slice.call(input.files || []); input.value = ''; onfiles(files); });
    return h('span', {class: 'filebtn'}, label, input);
  }
  function fail(e) { toast(t('error')); if (window.console) console.error(e); }

  function photoForm(asDocument) {
    var picked = [], previews = h('div', {class: 'previews'});
    var saveBtn = h('button', {class: 'btn', type: 'submit', disabled: true}, t('save'));
    var queue = Promise.resolve(), busy = 0, saving = false;
    function refresh() { saveBtn.disabled = saving || busy > 0 || !picked.length; saveBtn.textContent = busy > 0 ? t('wait') : t('save'); }
    function onfiles(files) {
      files.forEach(function (f) {
        busy++;
        queue = queue.then(function () { return processImage(f); }).then(function (p) {
          p.name = f.name || 'photo.jpg'; p.captured_at = f.lastModified ? new Date(f.lastModified).toISOString() : null;
          picked.push(p); previews.appendChild(h('img', {src: p.thumb, alt: ''}));
        }).catch(function (e) { toast(t('badImage')); if (window.console) console.warn(e); })
          .then(function () { busy--; refresh(); });
      });
      refresh();
    }
    var form = h('form', {novalidate: true},
      h('h1', {class: 'h1', text: asDocument ? t('doc') : t('photo')}),
      fileButton(asDocument ? t('takeDoc') : t('takePhoto'), asDocument ? {accept: 'image/*', capture: 'environment'} : {accept: 'image/*', multiple: true}, onfiles),
      previews,
      asDocument
        ? field(t('docType'), h('select', {name: 'doc_type'}, h('option', {value: 'consent'}, t('dConsent')), h('option', {value: 'notice'}, t('dNotice')), h('option', {value: 'other'}, t('dOther'))))
        : h('div', {class: 'lab'}, t('people'), seg('people', [['yes', t('yes')], ['no', t('no')], ['unknown', t('unknown')]], 'unknown', t('people')), h('span', {class: 'hint', text: t('peopleHint')})),
      field(t('caption'), h('input', {type: 'text', name: 'caption', placeholder: asDocument ? '' : t('captionPh'), autocomplete: 'off'})),
      linkField(lastLink()),
      asDocument ? null : field(t('place'), h('input', {type: 'text', name: 'place', placeholder: t('placePh'), autocomplete: 'off'}), t('placeHint')),
      h('p', {class: 'note', text: t('gps')}),
      saveBtn);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (saving || busy > 0) return;
      if (!picked.length) { toast(t('needFile')); return; }
      saving = true; refresh();
      var chain = Promise.resolve();
      picked.forEach(function (p) {
        chain = chain.then(function () { return sha256(p.buf); }).then(function (digest) {
          var it = {id: uuid(), type: asDocument ? 'document' : 'photo', created_at: new Date().toISOString(), caption: val(form, 'caption'),
                    link: val(form, 'link'), place: val(form, 'place'), thumb: p.thumb, exported_at: null,
                    file: {name: p.name.replace(/\.[^.]+$/, '') + '.jpg', mime: p.mime, size: p.buf.byteLength, sha256: digest, captured_at: p.captured_at, width: p.width, height: p.height}};
          if (asDocument) it.doc_type = val(form, 'doc_type') || 'other'; else it.people = val(form, 'people') || 'unknown';
          return putItem(it, {mime: p.mime, buf: p.buf});
        });
      });
      chain.then(function () { askPersist(); rememberLink(val(form, 'link')); toast(t('saved')); location.hash = '#/'; })
        .catch(function (e) { saving = false; refresh(); fail(e); });
    });
    shell({back: '#/'}, form);
  }

  function audioForm() {
    var picked = null, line = h('p', {class: 'fileline'});
    var saveBtn = h('button', {class: 'btn', type: 'submit', disabled: true}, t('save'));
    var form = h('form', {novalidate: true},
      h('h1', {class: 'h1', text: t('audio')}),
      h('p', {class: 'lead', text: t('audioHint')}),
      fileButton(t('chooseAudio'), {accept: 'audio/*,.m4a,.mp3,.wav,.aac,.ogg,.amr,.3gp'}, function (files) {
        var f = files[0]; if (!f) return;
        if (f.size > MAX_FILE) { toast(t('tooBig')); return; }
        picked = f; line.textContent = f.name + ' · ' + fmtSize(f.size); saveBtn.disabled = false;
      }),
      line, linkField(lastLink()),
      field(t('caption'), h('input', {type: 'text', name: 'caption', autocomplete: 'off'})),
      saveBtn);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!picked || saveBtn.disabled) { if (!picked) toast(t('needFile')); return; }
      saveBtn.disabled = true;
      readAs(picked).then(function (buf) {
        return sha256(buf).then(function (digest) {
          var it = {id: uuid(), type: 'audio', created_at: new Date().toISOString(), caption: val(form, 'caption'), link: val(form, 'link'), exported_at: null,
                    file: {name: picked.name, mime: picked.type || 'application/octet-stream', size: buf.byteLength, sha256: digest,
                           captured_at: picked.lastModified ? new Date(picked.lastModified).toISOString() : null}};
          return putItem(it, {mime: it.file.mime, buf: buf});
        });
      }).then(function () { askPersist(); rememberLink(val(form, 'link')); toast(t('saved')); location.hash = '#/'; })
        .catch(function (e) { saveBtn.disabled = false; fail(e); });
    });
    shell({back: '#/'}, form);
  }

  function listView() {
    allItems().then(function (items) {
      shell({back: '#/'}, [h('h1', {class: 'h1', text: t('items')}),
        items.length ? h('ul', {class: 'list'}, items.map(row)) : h('p', {class: 'empty', text: t('none')})]);
    });
  }

  function itemView(id) {
    getItem(id).then(function (it) {
      if (!it) { location.hash = '#/'; return; }
      var parts = [h('h1', {class: 'h1', text: T[lang].types[it.type]})];
      var form = h('form', {novalidate: true});
      if (it.type === 'note') {
        var ta = h('textarea', {name: 'text'}); ta.value = it.text;
        form.appendChild(h('div', {class: 'lab'}, t('kind'), seg('kind', [['observation', t('observation')], ['interpretation', t('interpretation')], ['reflexivite', t('reflexivite')]], it.kind, t('kind'))));
        form.appendChild(field(t('text'), ta));
      } else {
        if (it.thumb) parts.push(h('img', {class: 'photo-full', src: it.thumb, alt: it.caption || ''}));
        if (it.type === 'photo') form.appendChild(h('div', {class: 'lab'}, t('people'), seg('people', [['yes', t('yes')], ['no', t('no')], ['unknown', t('unknown')]], it.people || 'unknown', t('people'))));
        form.appendChild(field(t('caption'), h('input', {type: 'text', name: 'caption', value: it.caption || '', autocomplete: 'off'})));
      }
      append(form, linkField(it.link));
      if (it.type === 'note' || it.type === 'photo') form.appendChild(field(t('place'), h('input', {type: 'text', name: 'place', value: it.place || '', autocomplete: 'off'})));
      form.appendChild(h('button', {class: 'btn', type: 'submit'}, t('edit')));
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (it.type === 'note') { var txt = val(form, 'text'); if (!txt) { toast(t('needText')); return; } it.text = txt; it.kind = val(form, 'kind') || it.kind; }
        else { it.caption = val(form, 'caption'); if (it.type === 'photo') it.people = val(form, 'people') || it.people; }
        it.link = val(form, 'link'); if (form.elements.place) it.place = val(form, 'place');
        it.updated_at = new Date().toISOString(); it.exported_at = null;
        putItem(it).then(function () { rememberLink(it.link); toast(t('saved')); location.hash = '#/'; }).catch(fail);
      });
      var kv = h('dl', {class: 'kv'}, h('dt', null, t('created')), h('dd', null, fmtDate(it.created_at)),
        h('dt', null, t('state')), h('dd', null, it.exported_at ? t('exported') + ' · ' + fmtDate(it.exported_at) : t('pending')));
      if (it.file) append(kv, [h('dt', null, t('file')), h('dd', null, it.file.name + ' · ' + fmtSize(it.file.size)),
        h('dt', null, t('hash')), h('dd', {class: 'mono'}, 'sha256 ' + it.file.sha256.slice(0, 16) + '…')]);
      parts.push(form, h('section', {class: 'card'}, kv),
        h('button', {class: 'btn danger', type: 'button', onclick: function () {
          if (!window.confirm(t('delQ'))) return;
          delItem(it.id).then(function () { location.hash = '#/'; }).catch(fail);
        }}, t('del')));
      shell({back: '#/'}, parts);
    });
  }

  function exportView() {
    allItems().then(function (items) {
      var pending = items.filter(function (i) { return !i.exported_at; }).length;
      var out = h('div', {class: 'btns'});
      var buildBtn = h('button', {class: 'btn', type: 'submit', disabled: !items.length}, t('build'));
      var optNew = h('option', {value: 'new'}, t('exportNew') + ' (' + pending + ')'), optAll = h('option', {value: 'all'}, t('exportAll') + ' (' + items.length + ')');
      var lastUrl = null;
      function recount() {
        return allItems().then(function (xs) {
          var left = xs.filter(function (i) { return !i.exported_at; }).length;
          optNew.textContent = t('exportNew') + ' (' + left + ')'; optAll.textContent = t('exportAll') + ' (' + xs.length + ')';
          purge.hidden = xs.length - left <= 0;
        });
      }
      var form = h('form', {novalidate: true},
        h('h1', {class: 'h1', text: t('exportT')}), h('p', {class: 'lead', text: t('exportLead')}),
        field(t('exportWhat'), h('select', {name: 'scope'}, optNew, optAll)),
        buildBtn, out);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault(); buildBtn.disabled = true; buildBtn.textContent = t('building'); out.textContent = '';
        buildPackage(val(form, 'scope') !== 'all').then(function (pkg) {
          buildBtn.disabled = false; buildBtn.textContent = t('build');
          if (!pkg) { out.appendChild(h('p', {class: 'note', text: t('nothing')})); return; }
          var file = null; try { file = new File([pkg.blob], pkg.name, {type: 'application/zip'}); } catch (e) { file = null; }
          if (lastUrl) URL.revokeObjectURL(lastUrl);
          var url = lastUrl = URL.createObjectURL(pkg.blob);
          function done() { markExported(pkg.ids, pkg.at).then(recount).catch(fail); }
          out.appendChild(h('p', {class: 'ok', text: t('ready') + ' · ' + pkg.count + ' · ' + fmtSize(pkg.blob.size)}));
          out.appendChild(h('p', {class: 'fileline', text: pkg.name}));
          if (file && navigator.canShare && navigator.canShare({files: [file]})) {
            out.appendChild(h('button', {class: 'btn', type: 'button', onclick: function () {
              navigator.share({files: [file], title: pkg.name}).then(done).catch(function () { /* partage annulé */ });
            }}, t('share')));
          }
          out.appendChild(h('a', {class: 'btn sec', href: url, download: pkg.name, onclick: done}, t('download')));
          out.appendChild(h('p', {class: 'note', text: t('readyHint')}));
        }).catch(function (e) { buildBtn.disabled = false; buildBtn.textContent = t('build'); fail(e); });
      });
      var purge = h('button', {class: 'btn danger', type: 'button', hidden: items.length - pending <= 0, onclick: function () {
        if (!window.confirm(t('purgeQ'))) return;
        allItems().then(function (xs) { return Promise.all(xs.filter(function (i) { return i.exported_at; }).map(function (i) { return delItem(i.id); })); })
          .then(function () { toast(t('purged')); route(); }).catch(fail);
      }}, t('purge'));
      shell({back: '#/'}, [form, purge]);
    });
  }

  function settingsView() {
    var s = study();
    var storageLine = h('p', {class: 'note', text: ''});
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (e) {
        var p = navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false);
        return p.then(function (persisted) { storageLine.textContent = fmtSize(e.usage || 0) + ' ' + t('used') + '. ' + (persisted ? t('persistOn') : t('persistOff')); });
      }).catch(function () {});
    }
    var form = h('form', {novalidate: true},
      h('h1', {class: 'h1', text: t('settings')}),
      field(t('studyCode'), h('input', {type: 'text', name: 'code', value: s.code, placeholder: t('studyCodePh'), autocapitalize: 'characters', autocomplete: 'off'})),
      field(t('studyTitle'), h('input', {type: 'text', name: 'title', value: s.title, placeholder: t('studyTitlePh'), autocomplete: 'off'})),
      field(t('device'), h('input', {type: 'text', name: 'device', value: getLS('ct-device', ''), placeholder: t('devicePh'), autocomplete: 'off'})),
      field(t('lang'), h('select', {name: 'lang'}, [['fr', 'Français'], ['en', 'English'], ['ru', 'Русский']].map(function (o) {
        return h('option', {value: o[0], selected: o[0] === lang}, o[1]);
      }))),
      h('button', {class: 'btn', type: 'submit'}, t('save')));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      setLS('ct-study-code', val(form, 'code')); setLS('ct-study-title', val(form, 'title')); setLS('ct-device', val(form, 'device'));
      lang = val(form, 'lang') || lang; setLS('ct-lang', lang); toast(t('saved')); location.hash = '#/';
    });
    shell({back: '#/'}, [form,
      h('section', {class: 'card'}, h('h2', null, t('storage')), storageLine),
      standalone() ? h('p', {class: 'note ok', text: t('installed')}) : installCard(),
      h('button', {class: 'btn danger', type: 'button', onclick: function () {
        if (!window.confirm(t('wipeQ'))) return;
        wipeAll().then(function () { setLS('ct-draft', '{}'); setLS('ct-links', '[]'); delLS('ct-last-link'); toast(t('wiped')); location.hash = '#/'; }).catch(fail);
      }}, t('wipe')),
      guideLink(),
      h('p', {class: 'foot', text: 'Corpus terrain · ' + VERSION})]);
  }

  /* ------------------------------------------------------------------ navigation */
  function route() {
    var p = (location.hash || '#/').slice(1);
    if (p === '/note') noteForm();
    else if (p === '/photo') photoForm(false);
    else if (p === '/document') photoForm(true);
    else if (p === '/audio') audioForm();
    else if (p === '/elements') listView();
    else if (p.indexOf('/element/') === 0) itemView(p.slice(9));
    else if (p === '/paquet') exportView();
    else if (p === '/reglages') settingsView();
    else home();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if ((location.hash || '#/') === '#/') route(); });
  window.addEventListener('appinstalled', function () { deferredInstall = null; route(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne indisponible : la démo marche quand même */ });
  }
  route();
})();
