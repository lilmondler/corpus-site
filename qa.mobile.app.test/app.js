/* Corpus terrain : carnet de terrain sur le téléphone. Tout reste sur l'appareil (IndexedDB), aucun envoi réseau.
   Deux sorties : l'archive (ZIP : un document Word par note, photos et fichiers à côté) et, en second plan,
   le « paquet » corpus-terrain v1 que la plateforme importe (docs/product/terrain-package-v1.md). */
'use strict';
(function () {
  var VERSION = '0.3.5';
  /* Chrome refuse une valeur IndexedDB de plus de 127 Mo environ : la limite reste en dessous. */
  var MAX_FILE = 120 * 1024 * 1024;
  var MAIL_LIMIT = 20 * 1024 * 1024;
  /* Canal « qa » : la copie d'essai, servie à une autre adresse du même domaine (<html data-channel="qa">, posé par
     scripts/terrain_qa.py). Le domaine étant le même, la base, les réglages et le cache portent un autre nom : les notes
     du carnet principal ne sont jamais touchées. Sans cet attribut, tous les noms sont ceux de toujours. */
  var QA = document.documentElement.getAttribute('data-channel') === 'qa';
  var DB_NAME = QA ? 'corpus-terrain-qa' : 'corpus-terrain';
  function lsKey(k) { return QA ? k.replace(/^ct-/, 'ctqa-') : k; }

  /* ------------------------------------------------------------------ langues */
  /* Le français s'écrit ici avec des espaces ordinaires : nb() pose les insécables avant : ; ? ! et dans « ». */
  var T = {
    fr: {
      qaNote: 'Version de test : les notes d’ici sont séparées du carnet principal.',
      keep: 'Tout reste sur ce téléphone.', keepSub: 'Ni compte ni nuage.',
      newNote: 'Nouvelle note', newNoteD: 'Écrire, puis ajouter des photos', photo: 'Photo', audio: 'Audio', doc: 'Document',
      search: 'Rechercher dans le carnet', today: 'Aujourd’hui', yesterday: 'Hier', allFolders: 'Tout',
      empty: 'Votre carnet est vide. Touchez « Nouvelle note ». Elle ressemblera à ceci :',
      emptyM: 'Votre carnet est vide. Cliquez sur « Nouvelle note ». Elle ressemblera à ceci :',
      exTag: 'Exemple', exTitle: 'Observation au marché', exMeta: '10:12 · Marché d’Aligre', exText: 'Les habitués saluent le primeur par son prénom. Deux étals affichent leurs prix à la craie.',
      noResult: 'Rien ne correspond à cette recherche.', notArchived: 'pas encore dans une archive', backupHint: 'Ces notes n’existent que sur ce téléphone. Faites une archive régulièrement : un navigateur peut effacer les données d’un site resté longtemps fermé.', backupGo: 'Faire une archive',
      nPhotos: ['photo', 'photos'], nFiles: ['fichier', 'fichiers'], nNotes: ['note', 'notes'], nWords: ['mot', 'mots'], nAudio: ['audio', 'audios'],
      remind: ['note hors archive depuis le {d}.', 'notes hors archive depuis le {d}.'], remindGo: 'Faire une archive', remindLater: 'Masquer pendant une semaine',
      tabHome: 'Carnet', tabArchive: 'Archive', tabWhy: 'À propos', settings: 'Réglages', back: 'Carnet', backTo: 'Retour',
      insBar: 'Insérer dans le texte', insS: {stamp: 'Heure', photo: 'Photo', quote: 'Citation', place: 'Lieu', foot: 'Renvoi', draw: 'Dessin', table: 'Tableau', net: 'Schéma'}, insPhoto: 'Insérer une photo', insQuote: 'Insérer une citation', insPlace: 'Insérer un lieu', insFoot: 'Insérer une note de bas de page',
      quote: 'Citation', quotePh: 'Les mots, tels qu’ils ont été dits', who: 'Qui parle', whoPh: 'Un code ou un rôle : P3, vendeuse', netPh: 'Libellé : code ou rôle',
      foots: 'Notes de bas de page', footPh: 'Texte de la note', footN: 'Note {n}', footDel: 'Supprimer la note {n}', aNotes: 'Notes',
      blkMore: 'Déplacer ou supprimer', up: 'Monter', down: 'Descendre', delB: 'Supprimer', fromText: 'Retirer du texte', undo: 'Annuler',
      toText: 'Placer dans le texte', toTextS: 'Dans le texte',
      gone: {quote: 'Citation supprimée', place: 'Lieu supprimé', photo: 'Photo retirée du texte', draw: 'Dessin retiré du texte', table: 'Tableau supprimé', net: 'Schéma retiré du texte', foot: 'Note supprimée'},
      insDraw: 'Insérer un dessin', drawT: 'Dessin', drawEdit: 'Modifier le dessin', drawArea: 'Zone de dessin', pen: 'Couleur', pens: ['Noir', 'Bleu', 'Rouge', 'Vert', 'Orange'], eraser: 'Gomme',
      widthL: 'Épaisseur du trait', widths: ['Fin', 'Moyen', 'Épais'], redo: 'Rétablir', clear: 'Tout effacer', clearQ: 'Effacer tout le dessin ?', nDraw: ['dessin', 'dessins'], aDraw: 'Dessin',
      insTable: 'Insérer un tableau', table: 'Tableau', rowS: 'Ligne', colS: 'Colonne', addRow: 'Ajouter une ligne', addCol: 'Ajouter une colonne', delRow: 'Supprimer la ligne', delCol: 'Supprimer la colonne',
      headRow: 'La première ligne est un en-tête', cellL: 'Ligne {r}, colonne {c}', goneRow: 'Ligne supprimée', goneCol: 'Colonne supprimée',
      insNet: 'Insérer un schéma', netT: 'Schéma', netEdit: 'Modifier le schéma', netArea: 'Schéma : {n} points, {l} liens', netLabel: 'Libellé du point ou du lien',
      netHint: 'Touchez un endroit vide pour ajouter un point.', netHintLink: 'Touchez un point, puis un autre.', netLink: 'Relier', nNet: ['schéma', 'schémas'], aNet: 'Schéma', aNetCsv: 'réseau', aCsv: 'Liens',
      gapPh: 'Continuer le texte…', footOff: 'Sans place dans le texte', footOffN: 'Note sans place dans le texte', footPut: 'Placer à l’endroit du curseur', footOffDel: 'Supprimer la note sans place',
      drawGoneQ: 'Le dessin est vide. Le retirer de la note ?', netGoneQ: 'Le schéma n’a plus de point. Le retirer de la note ?', netAdd: 'Point', netAddL: 'Ajouter un point',
      nPts: ['point', 'points'], nLinks: ['lien', 'liens'], netHintM: 'Cliquez sur un endroit vide pour ajouter un point.', netHintLinkM: 'Cliquez sur un point, puis sur un autre.', aDraws: 'Dessins', aNets: 'Schémas',
      stamp: 'Insérer l’heure', pin: 'Épingler', unpin: 'Désépingler', pinned: 'Épinglées',
      shareNote: 'Partager la note', noteReady: 'Note prête', shareGo: 'Partager', wordGet: 'Télécharger le document Word', wordSaved: 'Document Word téléchargé',
      title: 'Titre', titlePh: 'Titre de la note', text: 'Texte', textPh: 'Ce que vous voyez, entendez, comprenez…',
      when: 'Date et heure', place: 'Lieu', placePh: 'Marché d’Aligre, allée centrale', placeHint: 'En mots. L’application ne demande jamais votre position.',
      folder: 'Enquête', folderPh: 'Par exemple : Marchés de quartier', folderHint: 'Facultatif. Pour ranger vos notes par enquête.',
      addCamera: 'Prendre une photo', addPhoto: 'Ajouter des photos', addFile: 'Joindre un fichier', fileHint: 'Audio du dictaphone, PDF… 120 Mo au plus par fichier.',
      gps: 'Les photos JPEG gardent leur taille et leur qualité. Les autres images (PNG, WebP) deviennent des JPEG, ramenés à 4096 px de côté s’ils sont plus grands. Les coordonnées GPS et les autres données cachées sont retirées.',
      attached: 'Photos et fichiers', remove: 'Retirer', removeQ: 'Retirer ce fichier de la note ?',
      more: 'Pour la plateforme Corpus (facultatif)', moreHint: 'Utile seulement si vous transférez ensuite vos notes vers la plateforme.',
      kind: 'Nature de la note', observation: 'Observation', interpretation: 'Interprétation', reflexivite: 'Réflexivité',
      link: 'Code de l’entretien ou de la personne', linkPh: 'INT-005, P-006…', linkHint: 'Un code, jamais un nom.',
      people: 'Des personnes sont-elles reconnaissables sur les photos ?', yes: 'Oui', no: 'Non', unknown: 'À vérifier',
      docType: 'Type de document', dConsent: 'Consentement signé', dNotice: 'Notice d’information', dOther: 'Autre document',
      done: 'Terminé', saved: 'Enregistré sur ce téléphone', saving: 'Enregistrement…', autosave: 'Tout s’enregistre à mesure que vous écrivez.',
      del: 'Supprimer cette note', delQ: 'Supprimer cette note et ses fichiers de ce téléphone ?', deleted: 'Note supprimée',
      untitled: 'Sans titre', wait: 'Préparation…', badImage: 'Image illisible. Essayez un autre fichier.',
      tooBig: 'Fichier trop lourd : 120 Mo au plus.', error: 'Enregistrement impossible. Le stockage du téléphone est peut-être plein.',
      types: {note: 'Note', photo: 'Photo', audio: 'Audio', document: 'Document'},
      archT: 'Archive Word', archLead: 'Un fichier ZIP à ouvrir sur l’ordinateur. Dedans : un document Word par note, avec sa date, son titre, son texte et ses photos. Les photos, les fichiers audio et les documents sont aussi rangés à côté.',
      scope: 'Que mettre dans l’archive', scAll: 'Tout le carnet', scNew: 'Depuis la dernière archive', scPeriod: 'Une période',
      from: 'Du', to: 'Au', whichFolder: 'Enquête', anyFolder: 'Toutes les enquêtes',
      build: 'Créer l’archive', building: 'Préparation', ready: 'Archive prête', share: 'Partager l’archive', download: 'Télécharger l’archive',
      nothing: 'Rien à exporter avec ce choix.', archFail: 'L’archive n’a pas pu être créée : la mémoire du téléphone n’a pas suffi. Vos notes sont intactes. Exportez par période ou par enquête, en plusieurs fois.', archEmpty: 'Le carnet est vide : il n’y a rien à exporter pour l’instant.',
      heavy: 'Plus de 20 Mo : trop lourd pour un courriel. Passez par AirDrop, un espace de fichiers ou le câble, ou exportez par période.',
      howGet: 'Comment la récupérer sur l’ordinateur', estimate: 'Taille estimée',
      purge: 'Supprimer du téléphone ce qui est déjà archivé', purgeQ: 'Supprimer de ce téléphone les notes déjà archivées ? Vérifiez d’abord que l’archive s’ouvre bien sur l’ordinateur.', purged: 'Notes archivées supprimées',
      toPlatform: 'Transférer vers la plateforme Corpus',
      aSummary: 'Sommaire.txt', aPhotos: 'Photos', aAudio: 'Audio', aDocs: 'Documents',
      aIntro: 'Archive créée avec Corpus terrain (moncorpus.fr/mobile/).', aIntro2: 'Un document Word par note. Les photos, les fichiers audio et les documents sont rangés dans les dossiers voisins.',
      aCreated: 'Créée le', aDate: 'Date', aPlace: 'Lieu', aFolder: 'Enquête', aType: 'Type', aFiles: 'Fichiers joints', aPhoto: 'Photo', aOrig: 'nom d’origine', aWord: 'Document',
      getT: 'Récupérer l’archive', getLead: 'L’archive est un fichier ZIP ordinaire. Voici comment l’amener du téléphone à l’ordinateur.',
      getIos: 'iPhone, iPad', getIosSteps: [
        'Créez l’archive, puis touchez « Partager l’archive ».',
        'Le plus simple : « Mail », en vous écrivant à vous-même. Vers un Mac tout proche : « AirDrop ».',
        'Ou « Enregistrer dans Fichiers », dans iCloud Drive ou l’espace de fichiers de votre université : l’archive apparaît sur l’ordinateur.',
        'Une messagerie convient aussi : envoyez l’archive dans une conversation avec vous-même.'],
      getAndroid: 'Android', getAndroidSteps: [
        'Créez l’archive. Si le bouton « Partager l’archive » apparaît, touchez-le et choisissez Gmail, Drive ou Quick Share.',
        'Sinon, touchez « Télécharger l’archive » : elle arrive dans le dossier Téléchargements.',
        'Ouvrez l’application Fichiers, appuyez longuement sur l’archive, puis « Partager » : courriel à vous-même, Drive, Quick Share, messagerie.',
        'Par câble USB : branchez le téléphone, choisissez « Transfert de fichiers », puis copiez l’archive depuis Téléchargements.'],
      getPc: 'Sur l’ordinateur', getPcSteps: [
        'Double-cliquez sur le fichier ZIP (sous Windows : clic droit, « Extraire tout »).',
        'Ouvrez les documents dans Word, LibreOffice, Pages ou Google Docs.',
        'Quand tout est bien arrivé, vous pouvez supprimer du téléphone ce qui est archivé.'],
      getLimits: 'À savoir', getLimitsList: [
        'Un courriel porte rarement plus de 20 à 25 Mo. Avec de l’audio ou beaucoup de photos, préférez AirDrop, Quick Share, un espace de fichiers ou le câble, ou exportez par période.',
        'Un fichier audio ne peut pas dépasser 120 Mo dans l’application.',
        'Sur iPhone, passer par le câble est peu commode : préférez AirDrop ou iCloud Drive.',
        'Dès que l’archive part par courriel, messagerie ou nuage, elle quitte le téléphone. Pour des matériaux sensibles, choisissez AirDrop, le câble (Android) ou l’espace de fichiers de votre établissement.'],
      whyT: 'Pourquoi un carnet à part', whyLead: 'On peut photographier avec l’appareil du téléphone, écrire dans Google Docs et tout se renvoyer ensuite. Voici ce que ce carnet fait mieux.',
      why: [
        ['La note et ses photos restent ensemble', 'Avec leur date, leur lieu et votre titre. Plus besoin de deviner, trois semaines après, quelle photo va avec quelle observation.'],
        ['Le terrain ne se mêle pas à votre vie', 'Vos notes de terrain et leurs photos sont rangées ici, pas au milieu de vos photos personnelles. Selon le téléphone, l’appareil photo peut tout de même garder une copie dans la galerie : vérifiez-le une fois.'],
        ['Rien ne part dans le nuage de quelqu’un d’autre', 'Pas de compte, pas de synchronisation. Vos notes ne quittent le téléphone que lorsque vous exportez l’archive.'],
        ['Les photos ne disent pas où vous étiez', 'Les coordonnées GPS et le modèle du téléphone sont retirés de chaque photo. Le lieu, c’est vous qui l’écrivez, en mots.'],
        ['Une seule archive au lieu de dix envois', 'Un document Word par note, daté et titré, les photos rangées à côté. Prêt à ouvrir sur l’ordinateur.'],
        ['Ça marche sans réseau', 'Dans le métro, dans une cave, à l’étranger. Et ce que vous écrivez s’enregistre à mesure, sans bouton.']],
      oneT: 'Une seule note pour toute l’observation', one: [
        'Sous le texte, une barre insère à l’endroit du curseur : l’heure, une photo, une citation, un lieu, une note de bas de page.',
        'Un dessin au doigt, un tableau, un schéma de qui parle avec qui : sans quitter la note.',
        'Chaque bloc se déplace ou se supprime, et une suppression s’annule.',
        'Le document Word reprend le même ordre. Le schéma est aussi exporté en CSV.'],
      handyT: 'Pratique sur le terrain', handy: [
        'L’icône d’horloge, sous le texte, insère l’heure à l’endroit du curseur.',
        '« Épingler » garde une note en tête du carnet : une grille d’entretien, par exemple.',
        '« Partager la note » envoie une seule note, en document Word.'],
      whyCorpusT: 'Et ensuite, Corpus', whyCorpus: 'Ce carnet est un petit outil gratuit de Corpus, la plateforme pour mener une enquête sociologique du terrain à l’analyse. Sur la plateforme, ces notes et ces photos deviennent un corpus : entretiens, codage, citations, statistiques.',
      whyCorpusLink: 'Découvrir Corpus sur moncorpus.fr',
      careT: 'Vos notes, votre responsabilité', care: [
        'Les données ne quittent pas ce téléphone : c’est donc vous qui en répondez.',
        'N’écrivez pas le nom des personnes enquêtées : un code ou un pseudonyme suffit.',
        'Gardez le téléphone verrouillé par un code. L’application ne chiffre pas elle-même ce qu’elle garde : c’est le verrouillage du téléphone qui protège.',
        'Exportez une archive régulièrement : si le téléphone est perdu ou si les données du navigateur sont effacées, ce qui n’a pas été exporté est perdu.'],
      setT: 'Réglages', lang: 'Langue', theme: 'Apparence', thAuto: 'Automatique', thLight: 'Claire', thDark: 'Sombre',
      storage: 'Stockage', used: 'utilisés sur ce téléphone', persistOn: 'Stockage protégé contre le nettoyage automatique.',
      persistOff: 'Le navigateur peut effacer ces données s’il manque de place. Sur iPhone, Safari les efface aussi après sept jours sans utilisation si l’application n’est pas installée. Installez l’application et exportez souvent.',
      advanced: 'Transfert vers la plateforme Corpus', studyCode: 'Code de l’étude', studyCodePh: 'MIGR-26-FR', device: 'Nom de cet appareil', devicePh: 'Téléphone de S.',
      wipe: 'Tout effacer sur ce téléphone', wipeQ: 'Effacer TOUTES les notes, photos et fichiers du carnet sur ce téléphone ? C’est définitif.', wiped: 'Tout a été effacé',
      install: 'Installer sur l’écran d’accueil', installApp: 'Installer l’application', installSub: 'Gratuit, en une minute', installPhone: 'Installer sur mon téléphone', installed: 'L’application est installée.',
      later: 'Plus tard', close: 'Fermer', insT: 'Installer Corpus terrain', insLead: 'Gratuit, sans inscription. Une minute suffit.',
      iosShare: 'Touchez Partager', iosShareSub: 'Le carré avec une flèche, en bas de l’écran.', iosShareSubPad: 'Le carré avec une flèche, en haut à droite.',
      iosDots: 'Touchez « … », puis « Partager »', iosDotsSub: 'Les trois points, à côté de la barre d’adresse.',
      iosAltOld: 'Pas de bouton Partager ? Touchez d’abord « … », puis « Partager ».', iosAltNew: 'Vous voyez déjà le bouton Partager, un carré avec une flèche ? Touchez-le directement.',
      iosAdd: 'Choisissez « Sur l’écran d’accueil »', iosAddSub: 'Faites défiler le menu si besoin, puis touchez « Ajouter ».',
      iosOpen: 'Ouvrez « Terrain »', iosOpenSub: 'Depuis sa nouvelle icône, une première fois avec une connexion.',
      here: 'Le bouton est ici', hereBar: 'Le bouton est dans la barre de Safari',
      iosNote: 'Sur iPhone, l’application installée garde ses données à part de Safari : installez-la d’abord, écrivez ensuite.',
      iosHas: 'Vous avez déjà écrit ici. Ces notes ne suivront pas dans l’application installée : faites d’abord une archive.',
      iosNoMenu: 'Pas de « Sur l’écran d’accueil » dans le menu ? Ouvrez d’abord cette page dans Safari.',
      safariT: 'Ouvrez cette page dans Safari', safariLead: 'Ici, l’installation est impossible. Copiez le lien, ouvrez Safari et collez-le dans la barre d’adresse.',
      chromeT: 'Ouvrez cette page dans Chrome', chromeLead: 'Ici, l’installation est impossible. Copiez le lien, ouvrez Chrome et collez-le dans la barre d’adresse.',
      copy: 'Copier le lien', copied: 'Lien copié', copyFail: 'Copie impossible. Sélectionnez le lien et copiez-le.',
      andLead: 'Touchez le bouton, puis confirmez « Installer ».', andMenu: 'Ouvrez le menu du navigateur', andMenuSub: 'Les trois points, en haut à droite.',
      andAdd: 'Choisissez « Installer l’application »', andAddSub: 'Ou « Ajouter à l’écran d’accueil », puis confirmez.',
      pcLead: 'Visez ce code avec l’appareil photo du téléphone : l’installation s’ouvre.', pcBtn: 'Installer sur cet ordinateur', pcOr: 'Ou ouvrez cette adresse sur le téléphone :',
      installedToast: 'Installée. Ouvrez « Terrain » depuis l’écran d’accueil.', updated: 'Application mise à jour',
      nextT: 'Et maintenant ?', nextIos: 'Touchez « Partager l’archive », puis « Mail » pour vous l’envoyer, ou « AirDrop » vers un Mac.', nextAndroid: 'Touchez « Partager l’archive », puis Gmail, Drive ou Quick Share.',
      nextDl: 'Touchez « Télécharger l’archive » : elle arrive dans vos téléchargements.', nextPc: 'Sur l’ordinateur, ouvrez le fichier ZIP : un document Word par note.',
      closeTabs: 'Fermez les autres onglets de Corpus terrain pour terminer la mise à jour.', closeTabsSafe: 'Vos notes sont intactes. L’application reprendra toute seule.', offline: 'Fonctionne sans réseau', guide: 'Mode d’emploi', about: 'Version', free: 'Gratuit, sans inscription',
      pkgT: 'Paquet pour Corpus', pkgLead: 'Pour celles et ceux qui utilisent la plateforme Corpus : un fichier ZIP que la plateforme importe dans votre enquête. Pour lire vos notes sur l’ordinateur, préférez l’archive Word.',
      pkgWhat: 'Contenu', pkgNew: 'Depuis le dernier paquet', pkgAll: 'Tout le carnet', pkgBuild: 'Créer le paquet', pkgShare: 'Partager le paquet', pkgDownload: 'Télécharger le paquet',
      pkgReady: 'Paquet prêt', pkgSkipped: 'Les fichiers qui ne sont ni des images ni de l’audio restent hors du paquet : ils sont dans l’archive Word.'
    },
    en: {
      qaNote: 'Test version: notes here are separate from the main notebook.',
      keep: 'Your notes stay on this phone.', keepSub: 'No account, no cloud.',
      newNote: 'New note', newNoteD: 'Write, then add photos', photo: 'Photo', audio: 'Audio', doc: 'Document',
      search: 'Search notes', today: 'Today', yesterday: 'Yesterday', allFolders: 'All',
      empty: 'No notes yet. Tap “New note” to start. Here’s what one looks like:',
      emptyM: 'No notes yet. Click “New note” to start. Here’s what one looks like:',
      exTag: 'Example', exTitle: 'Saturday farmers market', exMeta: '10:12 AM · Main aisle', exText: 'Regulars greet the produce vendor by name. Two stalls post their prices on chalkboards.',
      noResult: 'No notes match your search.', notArchived: 'not exported yet', backupHint: 'These notes exist only on this phone. Export them regularly: a browser can clear a site’s data if you haven’t opened it in a while.', backupGo: 'Export now',
      nPhotos: ['photo', 'photos'], nFiles: ['file', 'files'], nNotes: ['note', 'notes'], nWords: ['word', 'words'], nAudio: ['recording', 'recordings'],
      remind: ['note not exported since {d}.', 'notes not exported since {d}.'], remindGo: 'Export now', remindLater: 'Hide for a week',
      tabHome: 'Notes', tabArchive: 'Export', tabWhy: 'About', settings: 'Settings', back: 'Notes', backTo: 'Back',
      insBar: 'Insert into note', insS: {stamp: 'Time', photo: 'Photo', quote: 'Quote', place: 'Place', foot: 'Footnote', draw: 'Sketch', table: 'Table', net: 'Diagram'}, insPhoto: 'Insert photo', insQuote: 'Insert quote', insPlace: 'Insert place', insFoot: 'Insert footnote',
      quote: 'Quote', quotePh: 'The words as spoken', who: 'Speaker', whoPh: 'A code or role: P3, vendor', netPh: 'Label: code or role',
      foots: 'Footnotes', footPh: 'Footnote text', footN: 'Footnote {n}', footDel: 'Delete footnote {n}', aNotes: 'Notes',
      blkMore: 'Move or delete', up: 'Move up', down: 'Move down', delB: 'Delete', fromText: 'Remove from text', undo: 'Undo',
      toText: 'Move into text', toTextS: 'Into text',
      gone: {quote: 'Quote deleted', place: 'Place deleted', photo: 'Photo moved back below the text', draw: 'Sketch moved back below the text', table: 'Table deleted', net: 'Diagram moved back below the text', foot: 'Footnote deleted'},
      insDraw: 'Insert sketch', drawT: 'Sketch', drawEdit: 'Edit sketch', drawArea: 'Drawing area', pen: 'Color', pens: ['Black', 'Blue', 'Red', 'Green', 'Orange'], eraser: 'Eraser',
      widthL: 'Line width', widths: ['Thin', 'Medium', 'Thick'], redo: 'Redo', clear: 'Clear', clearQ: 'Clear the whole sketch?', nDraw: ['sketch', 'sketches'], aDraw: 'Sketch',
      insTable: 'Insert table', table: 'Table', rowS: 'Row', colS: 'Column', addRow: 'Add row', addCol: 'Add column', delRow: 'Delete row', delCol: 'Delete column',
      headRow: 'First row is a header', cellL: 'Row {r}, column {c}', goneRow: 'Row deleted', goneCol: 'Column deleted',
      insNet: 'Insert diagram', netT: 'Diagram', netEdit: 'Edit diagram', netArea: 'Diagram: {n} points, {l} links', netLabel: 'Label for the point or link',
      netHint: 'Tap an empty spot to add a point.', netHintLink: 'Tap one point, then another.', netLink: 'Connect', nNet: ['diagram', 'diagrams'], aNet: 'Diagram', aNetCsv: 'network', aCsv: 'Links',
      gapPh: 'Keep writing…', footOff: 'Not placed in the text', footOffN: 'Footnote without a place in the text', footPut: 'Place at the cursor', footOffDel: 'Delete the unplaced footnote',
      drawGoneQ: 'The sketch is empty. Remove it from the note?', netGoneQ: 'The diagram has no points left. Remove it from the note?', netAdd: 'Point', netAddL: 'Add point',
      nPts: ['point', 'points'], nLinks: ['link', 'links'], netHintM: 'Click an empty spot to add a point.', netHintLinkM: 'Click one point, then another.', aDraws: 'Sketches', aNets: 'Diagrams',
      stamp: 'Insert time', pin: 'Pin', unpin: 'Unpin', pinned: 'Pinned',
      shareNote: 'Share note', noteReady: 'Note ready', shareGo: 'Share', wordGet: 'Download Word document', wordSaved: 'Word document downloaded',
      title: 'Title', titlePh: 'Title', text: 'Note', textPh: 'What you see, hear, and notice…',
      when: 'Date and time', place: 'Place', placePh: 'Farmers market, main aisle', placeHint: 'Type it in. The app never asks for your location.',
      folder: 'Study', folderPh: 'For example: Neighborhood markets', folderHint: 'Optional. Groups your notes by study.',
      addCamera: 'Take photo', addPhoto: 'Add photos', addFile: 'Attach file', fileHint: 'Voice memos, PDFs, and other files: up to 120 MB each.',
      gps: 'GPS location and other hidden data are removed from every photo. JPEG photos keep their original size and quality. Other images (PNG, WebP) are converted to JPEG and scaled down to 4096 px on the long side if they are larger.',
      attached: 'Photos and files', remove: 'Remove', removeQ: 'Remove this file from the note?',
      more: 'For the Corpus platform (optional)', moreHint: 'Only needed if you plan to import your notes into the Corpus platform later.',
      kind: 'Note type', observation: 'Observation', interpretation: 'Interpretation', reflexivite: 'Reflexivity',
      link: 'Interview or participant code', linkPh: 'INT-005, P-006…', linkHint: 'Use a code, never a name.',
      people: 'Can anyone be identified in the photos?', yes: 'Yes', no: 'No', unknown: 'Not sure',
      docType: 'Document type', dConsent: 'Signed consent form', dNotice: 'Information sheet', dOther: 'Other document',
      done: 'Done', saved: 'Saved on this phone', saving: 'Saving…', autosave: 'Your note saves automatically as you type.',
      del: 'Delete note', delQ: 'Delete this note and its files from this phone?', deleted: 'Note deleted',
      untitled: 'Untitled', wait: 'Adding…', badImage: 'Couldn’t read this image. Try another file.',
      tooBig: 'This file is too large. The limit is 120 MB.', error: 'Couldn’t save. Your phone’s storage may be full.',
      types: {note: 'Note', photo: 'Photo', audio: 'Audio', document: 'Document'},
      archT: 'Export to Word', archLead: 'Creates a ZIP file to open on your computer. Inside: a Word document for each note, with its date, title, text, and photos. The original photos, audio, and documents come along in their own folders.',
      scope: 'What to export', scAll: 'All notes', scNew: 'New since last export', scPeriod: 'Date range',
      from: 'From', to: 'To', whichFolder: 'Study', anyFolder: 'All studies',
      build: 'Create ZIP file', building: 'Exporting', ready: 'Export ready', share: 'Share ZIP file', download: 'Download ZIP file',
      nothing: 'No notes match this selection.', archFail: 'Couldn’t create the export: your phone ran out of memory. Your notes are safe. Try a smaller export, by date range or by study.', archEmpty: 'No notes to export yet.',
      heavy: 'Over 20 MB: too large for email. Use AirDrop, cloud storage, or a cable, or export a shorter date range.',
      howGet: 'How to get the file onto your computer', estimate: 'About',
      purge: 'Delete exported notes from this phone', purgeQ: 'Delete the notes you’ve already exported from this phone? First make sure the ZIP file opens on your computer.', purged: 'Exported notes deleted',
      toPlatform: 'Send to the Corpus platform',
      aSummary: 'Contents.txt', aPhotos: 'Photos', aAudio: 'Audio', aDocs: 'Documents',
      aIntro: 'Exported from Corpus terrain (moncorpus.fr/en/mobile/).', aIntro2: 'One Word document per note. Photos, audio, and documents are in the folders alongside.',
      aCreated: 'Created', aDate: 'Date', aPlace: 'Place', aFolder: 'Study', aType: 'Type', aFiles: 'Attachments', aPhoto: 'Photo', aOrig: 'original name', aWord: 'Document',
      getT: 'Get the file onto your computer', getLead: 'The export is a regular ZIP file. Here’s how to move it from your phone to your computer.',
      getIos: 'iPhone, iPad', getIosSteps: [
        'Create the ZIP file, then tap “Share ZIP file”.',
        'Easiest: choose Mail and send it to yourself. Sending to a nearby Mac? Use AirDrop.',
        'Or choose “Save to Files” and pick iCloud Drive or your university’s cloud storage. The file will show up on your computer.',
        'A messaging app works too: send the file to yourself.'],
      getAndroid: 'Android', getAndroidSteps: [
        'Create the ZIP file. If you see “Share ZIP file”, tap it and choose Gmail, Drive, or Quick Share.',
        'Otherwise, tap “Download ZIP file”. It goes to your Downloads folder.',
        'Open the Files app, touch and hold the ZIP file, then tap “Share”: email it to yourself, or use Drive, Quick Share, or a messaging app.',
        'With a USB cable: connect your phone, choose “File transfer”, and copy the file from Downloads.'],
      getPc: 'On your computer', getPcSteps: [
        'Double-click the ZIP file (on Windows: right-click, then “Extract All”).',
        'Open the documents in Word, LibreOffice, Pages, or Google Docs.',
        'Once everything has arrived safely, you can delete the exported notes from your phone.'],
      getLimits: 'Good to know', getLimitsList: [
        'Most email services limit attachments to 20 to 25 MB. For audio or lots of photos, use AirDrop, Quick Share, cloud storage, or a cable, or export a shorter date range.',
        'Each attached file can be up to 120 MB.',
        'On iPhone, transferring by cable is a hassle. AirDrop or iCloud Drive is easier.',
        'Once you send the export by email, messaging app, or cloud storage, it is no longer only on your phone. For sensitive material, use AirDrop, a cable (Android), or your institution’s storage.'],
      whyT: 'Why a separate notebook?', whyLead: 'You could take photos with your camera app, write in Google Docs, and email everything to yourself later. Here’s what this notebook does better.',
      why: [
        ['Notes and photos stay together', 'Each note keeps its photos, date, place, and title. Three weeks later, you won’t have to guess which photo goes with which observation.'],
        ['Fieldwork stays separate from your personal life', 'Field notes and their photos live here, not mixed in with your personal photos. Some phones still save a copy of camera shots to the gallery: check yours once.'],
        ['Nothing goes to someone else’s cloud', 'No account, no syncing. Your notes leave the phone only when you export them.'],
        ['Photos don’t reveal where you were', 'GPS coordinates and the phone model are removed from every photo. The place is whatever you type.'],
        ['One export instead of ten emails', 'A dated, titled Word document for each note, with its photos alongside. Ready to open on your computer.'],
        ['Works offline', 'On the subway, in a basement, abroad. And everything saves as you type, with no Save button.']],
      oneT: 'One note for the whole observation', one: [
        'The bar under the text inserts at the cursor: the time, a photo, a quote, a place, a footnote.',
        'Sketch with your finger, add a table, or map who talks to whom, all without leaving the note.',
        'Move or delete any block. A deletion can be undone.',
        'The Word document keeps the same order. Diagrams also export as CSV.'],
      handyT: 'Handy in the field', handy: [
        'The clock icon under the text inserts the current time at the cursor.',
        'Pin a note, like an interview guide, to keep it at the top of your notes.',
        '“Share note” sends a single note as a Word document.'],
      whyCorpusT: 'Next step: Corpus', whyCorpus: 'This notebook is a small free tool from Corpus, a platform for running a sociological study from fieldwork through analysis. On the platform, these notes and photos become part of a corpus: interviews, coding, quotes, statistics.',
      whyCorpusLink: 'Learn more at moncorpus.fr',
      careT: 'Your notes, your responsibility', care: [
        'Your data never leaves this phone, which means you are responsible for it.',
        'Don’t write participants’ names. Use a code or a pseudonym.',
        'Keep your phone locked with a passcode. The app doesn’t encrypt what it stores: your phone’s lock is the protection.',
        'Export regularly. If you lose the phone or clear your browser data, anything you haven’t exported is gone.'],
      setT: 'Settings', lang: 'Language', theme: 'Appearance', thAuto: 'Automatic', thLight: 'Light', thDark: 'Dark',
      storage: 'Storage', used: 'used on this phone', persistOn: 'Protected from automatic cleanup.',
      persistOff: 'The browser may clear this data if your phone runs low on space. On iPhone, Safari also clears it after seven days without use unless the app is installed. Install the app and export often.',
      advanced: 'For the Corpus platform', studyCode: 'Study code', studyCodePh: 'MIGR-26-FR', device: 'Device name', devicePh: 'Field phone 1',
      wipe: 'Erase everything on this phone', wipeQ: 'Erase ALL notes, photos, and files in this notebook from this phone? This can’t be undone.', wiped: 'Everything erased',
      install: 'Add to your Home Screen', installApp: 'Install the app', installSub: 'Free. Takes a minute.', installPhone: 'Install on my phone', installed: 'The app is installed.',
      later: 'Not now', close: 'Close', insT: 'Install Corpus terrain', insLead: 'Free, no sign-up. It takes a minute.',
      iosShare: 'Tap Share', iosShareSub: 'The square with an arrow, at the bottom of the screen.', iosShareSubPad: 'The square with an arrow, at the top right.',
      iosDots: 'Tap “…”, then “Share”', iosDotsSub: 'The three dots next to the address bar.',
      iosAltOld: 'Don’t see the Share button? Tap “…” first, then “Share”.', iosAltNew: 'Already see the Share button (a square with an arrow)? Just tap it.',
      iosAdd: 'Tap “Add to Home Screen”', iosAddSub: 'Scroll down if you don’t see it, then tap “Add”.',
      iosOpen: 'Open “Terrain”', iosOpenSub: 'Tap its new icon. You need to be online the first time.',
      here: 'The button is here', hereBar: 'The button is in Safari’s toolbar',
      iosNote: 'On iPhone, the installed app keeps its notes separate from Safari. Install first, then start writing.',
      iosHas: 'You’ve already written notes here. They won’t carry over to the installed app, so export them first.',
      iosNoMenu: 'No “Add to Home Screen” in the menu? Open this page in Safari first.',
      safariT: 'Open this page in Safari', safariLead: 'You can’t install the app from this browser. Copy the link, open Safari, and paste it into the address bar.',
      chromeT: 'Open this page in Chrome', chromeLead: 'You can’t install the app from this browser. Copy the link, open Chrome, and paste it into the address bar.',
      copy: 'Copy link', copied: 'Link copied', copyFail: 'Couldn’t copy. Select the link and copy it yourself.',
      andLead: 'Tap the button, then confirm with “Install”.', andMenu: 'Open the browser menu', andMenuSub: 'The three dots at the top right.',
      andAdd: 'Tap “Install app”', andAddSub: 'Or “Add to Home screen”, then confirm.',
      pcLead: 'Point your phone’s camera at this code to open the install screen.', pcBtn: 'Install on this computer', pcOr: 'Or open this address on your phone:',
      installedToast: 'Installed. Open “Terrain” from your Home Screen.', updated: 'App updated',
      nextT: 'Next steps', nextIos: 'Tap “Share ZIP file”, then choose Mail to send it to yourself, or AirDrop to send it to a Mac.', nextAndroid: 'Tap “Share ZIP file”, then choose Gmail, Drive, or Quick Share.',
      nextDl: 'Tap “Download ZIP file”. It goes to your Downloads folder.', nextPc: 'On your computer, open the ZIP file. You’ll find one Word document per note.',
      closeTabs: 'Close any other Corpus terrain tabs to finish updating.', closeTabsSafe: 'Your notes are safe. The app will pick up where it left off.', offline: 'Works offline', guide: 'User guide', about: 'Version', free: 'Free, no sign-up',
      pkgT: 'Send to Corpus', pkgLead: 'For Corpus platform users: a ZIP file that the platform imports into your study. To read your notes on a computer, use Export to Word instead.',
      pkgWhat: 'Include', pkgNew: 'New since last package', pkgAll: 'All notes', pkgBuild: 'Create package', pkgShare: 'Share package', pkgDownload: 'Download package',
      pkgReady: 'Package ready', pkgSkipped: 'Only images and audio go into the package. Other files are in the Word export.'
    },
    ru: {
      qaNote: 'Тестовая версия: заметки здесь отдельные от основного блокнота.',
      keep: 'Всё остаётся на этом телефоне.', keepSub: 'Без аккаунта и облака.',
      newNote: 'Новая заметка', newNoteD: 'Записать, потом добавить фото', photo: 'Фото', audio: 'Аудио', doc: 'Документ',
      search: 'Поиск по блокноту', today: 'Сегодня', yesterday: 'Вчера', allFolders: 'Все',
      empty: 'Блокнот пуст. Нажмите «Новая заметка». Она будет выглядеть так:',
      emptyM: 'Блокнот пуст. Нажмите «Новая заметка». Она будет выглядеть так:',
      exTag: 'Пример', exTitle: 'Наблюдение на рынке', exMeta: '10:12 · Рынок, центральный ряд', exText: 'Постоянные покупатели здороваются с продавцом по имени. На двух прилавках цены написаны мелом.',
      noResult: 'Ничего не найдено.', notArchived: 'ещё не в архиве', backupHint: 'Эти заметки есть только на этом телефоне. Регулярно делайте архив: браузер может стереть данные сайта, который давно не открывали.', backupGo: 'Сделать архив',
      nPhotos: ['фото', 'фото'], nFiles: ['файл', 'файла', 'файлов'], nNotes: ['заметка', 'заметки', 'заметок'], nWords: ['слово', 'слова', 'слов'], nAudio: ['аудио', 'аудио'],
      remind: ['заметка не выгружена с {d}.', 'заметки не выгружены с {d}.', 'заметок не выгружено с {d}.'], remindGo: 'Выгрузить', remindLater: 'Скрыть на неделю',
      tabHome: 'Блокнот', tabArchive: 'Архив', tabWhy: 'О блокноте', settings: 'Настройки', back: 'Блокнот', backTo: 'Назад',
      insBar: 'Вставить в текст', insS: {stamp: 'Время', photo: 'Фото', quote: 'Цитата', place: 'Место', foot: 'Сноска', draw: 'Рисунок', table: 'Таблица', net: 'Схема'}, insPhoto: 'Вставить фото', insQuote: 'Вставить цитату', insPlace: 'Вставить место', insFoot: 'Вставить сноску',
      quote: 'Цитата', quotePh: 'Слова, как они прозвучали', who: 'Кто сказал', whoPh: 'Шифр или роль, не имя', netPh: 'Подпись: шифр или роль',
      foots: 'Сноски', footPh: 'Текст сноски', footN: 'Сноска {n}', footDel: 'Удалить сноску {n}', aNotes: 'Примечания',
      blkMore: 'Переместить или удалить', up: 'Выше', down: 'Ниже', delB: 'Удалить', fromText: 'Убрать из текста', undo: 'Отменить',
      toText: 'Вставить в текст', toTextS: 'В текст',
      gone: {quote: 'Цитата удалена', place: 'Место удалено', photo: 'Фото убрано из текста', draw: 'Рисунок убран из текста', table: 'Таблица удалена', net: 'Схема убрана из текста', foot: 'Сноска удалена'},
      insDraw: 'Вставить рисунок', drawT: 'Рисунок', drawEdit: 'Изменить рисунок', drawArea: 'Поле для рисования', pen: 'Цвет', pens: ['Чёрный', 'Синий', 'Красный', 'Зелёный', 'Оранжевый'], eraser: 'Ластик',
      widthL: 'Толщина линии', widths: ['Тонкая', 'Средняя', 'Толстая'], redo: 'Вернуть', clear: 'Очистить', clearQ: 'Стереть весь рисунок?', nDraw: ['рисунок', 'рисунка', 'рисунков'], aDraw: 'Рисунок',
      insTable: 'Вставить таблицу', table: 'Таблица', rowS: 'Строка', colS: 'Столбец', addRow: 'Добавить строку', addCol: 'Добавить столбец', delRow: 'Удалить строку', delCol: 'Удалить столбец',
      headRow: 'Первая строка как шапка', cellL: 'Строка {r}, столбец {c}', goneRow: 'Строка удалена', goneCol: 'Столбец удалён',
      insNet: 'Вставить схему', netT: 'Схема', netEdit: 'Изменить схему', netArea: 'Схема: точек {n}, связей {l}', netLabel: 'Подпись точки или связи',
      netHint: 'Нажмите на пустое место, чтобы добавить точку.', netHintLink: 'Нажмите одну точку, затем другую.', netLink: 'Связать', nNet: ['схема', 'схемы', 'схем'], aNet: 'Схема', aNetCsv: 'сеть', aCsv: 'Связи',
      gapPh: 'Продолжить текст…', footOff: 'Без места в тексте', footOffN: 'Сноска без места в тексте', footPut: 'Поставить туда, где курсор', footOffDel: 'Удалить сноску без места',
      drawGoneQ: 'Рисунок пуст. Убрать его из заметки?', netGoneQ: 'На схеме не осталось точек. Убрать её из заметки?', netAdd: 'Точка', netAddL: 'Добавить точку',
      nPts: ['точка', 'точки', 'точек'], nLinks: ['связь', 'связи', 'связей'], netHintM: 'Щёлкните по пустому месту, чтобы добавить точку.', netHintLinkM: 'Щёлкните одну точку, затем другую.', aDraws: 'Рисунки', aNets: 'Схемы',
      stamp: 'Вставить время', pin: 'Закрепить', unpin: 'Открепить', pinned: 'Закреплённые',
      shareNote: 'Поделиться заметкой', noteReady: 'Заметка готова', shareGo: 'Поделиться', wordGet: 'Скачать документ Word', wordSaved: 'Документ Word скачан',
      title: 'Название', titlePh: 'Название заметки', text: 'Текст', textPh: 'Что вы видите, слышите, понимаете…',
      when: 'Дата и время', place: 'Место', placePh: 'Рынок, центральный ряд', placeHint: 'Словами. Приложение никогда не запрашивает геопозицию.',
      folder: 'Исследование', folderPh: 'Например: Районные рынки', folderHint: 'Необязательно. Помогает разложить заметки по исследованиям.',
      addCamera: 'Снять фото', addPhoto: 'Добавить фото', addFile: 'Прикрепить файл', fileHint: 'Запись с диктофона, PDF… Не больше 120 МБ на файл.',
      gps: 'Фото JPEG сохраняют размер и качество. Другие изображения (PNG, WebP) становятся JPEG и уменьшаются до 4096 px по длинной стороне, если они больше. Координаты GPS и другие скрытые данные удаляются.',
      attached: 'Фото и файлы', remove: 'Убрать', removeQ: 'Убрать этот файл из заметки?',
      more: 'Для платформы Corpus (необязательно)', moreHint: 'Нужно, только если вы потом перенесёте заметки на платформу.',
      kind: 'Вид заметки', observation: 'Наблюдение', interpretation: 'Интерпретация', reflexivite: 'Рефлексия',
      link: 'Шифр интервью или участника', linkPh: 'INT-005, P-006…', linkHint: 'Шифр, не имя.',
      people: 'Есть ли на фото узнаваемые люди?', yes: 'Да', no: 'Нет', unknown: 'Не знаю',
      docType: 'Тип документа', dConsent: 'Подписанное согласие', dNotice: 'Информационный лист', dOther: 'Другой документ',
      done: 'Готово', saved: 'Сохранено на телефоне', saving: 'Сохранение…', autosave: 'Всё сохраняется, пока вы пишете.',
      del: 'Удалить заметку', delQ: 'Удалить эту заметку и её файлы с телефона?', deleted: 'Заметка удалена',
      untitled: 'Без названия', wait: 'Добавление…', badImage: 'Не удалось прочитать изображение. Попробуйте другой файл.',
      tooBig: 'Файл слишком большой: не больше 120 МБ.', error: 'Не удалось сохранить. Возможно, на телефоне не осталось места.',
      types: {note: 'Заметка', photo: 'Фото', audio: 'Аудио', document: 'Документ'},
      archT: 'Архив в Word', archLead: 'ZIP-файл, который открывается на компьютере. Внутри: документ Word на каждую заметку, с датой, названием, текстом и фото. Фото, аудио и документы лежат рядом в папках.',
      scope: 'Что положить в архив', scAll: 'Весь блокнот', scNew: 'Новое с прошлого архива', scPeriod: 'За период',
      from: 'С', to: 'По', whichFolder: 'Исследование', anyFolder: 'Все исследования',
      build: 'Создать архив', building: 'Подготовка', ready: 'Архив готов', share: 'Поделиться архивом', download: 'Скачать архив',
      nothing: 'Под этот выбор не подходит ни одна заметка.', archFail: 'Архив не удалось создать: телефону не хватило памяти. Заметки в сохранности. Выгрузите по периодам или по исследованиям, в несколько приёмов.', archEmpty: 'Блокнот пуст: выгружать пока нечего.',
      heavy: 'Больше 20 МБ: для письма это слишком много. Передайте через AirDrop, файловое хранилище или кабель либо выгрузите за период.',
      howGet: 'Как забрать архив на компьютер', estimate: 'Примерный размер',
      purge: 'Удалить с телефона то, что уже в архиве', purgeQ: 'Удалить с телефона заметки, которые уже в архиве? Сначала убедитесь, что архив открывается на компьютере.', purged: 'Заметки из архива удалены',
      toPlatform: 'Перенести на платформу Corpus',
      aSummary: 'Содержание.txt', aPhotos: 'Фото', aAudio: 'Аудио', aDocs: 'Документы',
      aIntro: 'Архив создан в Corpus terrain (moncorpus.fr/ru/mobile/).', aIntro2: 'На каждую заметку один документ Word. Фото, аудио и документы лежат в соседних папках.',
      aCreated: 'Создан', aDate: 'Дата', aPlace: 'Место', aFolder: 'Исследование', aType: 'Тип', aFiles: 'Прикреплённые файлы', aPhoto: 'Фото', aOrig: 'исходное имя', aWord: 'Документ',
      getT: 'Как забрать архив', getLead: 'Архив сохраняется как обычный ZIP-файл. Вот как перенести его с телефона на компьютер.',
      getIos: 'iPhone, iPad', getIosSteps: [
        'Создайте архив и нажмите «Поделиться архивом».',
        'Проще всего: «Почта», письмо самому себе. На Mac рядом: «AirDrop».',
        'Или «Сохранить в Файлы», в iCloud Drive или файловое хранилище университета: архив появится на компьютере.',
        'Подойдёт и мессенджер: отправьте архив в чат с самим собой («Избранное» в Telegram).'],
      getAndroid: 'Android', getAndroidSteps: [
        'Создайте архив. Если появилась кнопка «Поделиться архивом», нажмите её и выберите Gmail, Диск или Quick Share.',
        'Если нет, нажмите «Скачать архив»: он окажется в папке «Загрузки».',
        'Откройте приложение «Файлы», нажмите на архив и удерживайте, затем «Поделиться»: письмо себе, Диск, Quick Share, мессенджер.',
        'По кабелю USB: подключите телефон, выберите «Передача файлов» и скопируйте архив из «Загрузок».'],
      getPc: 'На компьютере', getPcSteps: [
        'Дважды щёлкните по ZIP-файлу (в Windows: правая кнопка, «Извлечь всё»).',
        'Откройте документы в Word, LibreOffice, Pages или Google Docs.',
        'Когда всё дошло, можно удалить с телефона то, что уже в архиве.'],
      getLimits: 'Что стоит знать', getLimitsList: [
        'В письмо редко помещается больше 20–25 МБ. Если есть аудио или много фото, лучше AirDrop, Quick Share, файловое хранилище или кабель либо выгрузка за период.',
        'Один аудиофайл в приложении не может быть больше 120 МБ.',
        'На iPhone переносить по кабелю неудобно: лучше AirDrop или iCloud Drive.',
        'Как только архив уходит по почте, в мессенджер или в облако, он покидает телефон. Для чувствительных материалов выбирайте AirDrop, кабель (Android) или хранилище вашего университета.'],
      whyT: 'Почему отдельный блокнот', whyLead: 'Можно снимать на камеру телефона, писать в Google Docs, а потом пересылать всё себе. Вот что этот блокнот делает лучше.',
      why: [
        ['Заметка и её фото остаются вместе', 'С датой, местом и вашим названием. Через три недели не придётся гадать, какое фото к какому наблюдению.'],
        ['Поле не смешивается с личной жизнью', 'Полевые заметки и фото к ним лежат здесь, а не среди личных снимков. На некоторых телефонах камера всё же оставляет копию в галерее: проверьте один раз.'],
        ['Ничего не уходит в чужое облако', 'Ни аккаунта, ни синхронизации. Заметки покидают телефон, только когда вы выгружаете архив.'],
        ['Фото не выдают, где вы были', 'Координаты GPS и модель телефона удаляются из каждого фото. Место вы пишете сами, словами.'],
        ['Один архив вместо десяти пересылок', 'Документ Word на каждую заметку, с датой и названием, фото лежат рядом. Остаётся открыть на компьютере.'],
        ['Работает без сети', 'В метро, в подвале, за границей. А написанное сохраняется само, по ходу, без кнопки.']],
      oneT: 'Одна запись на всё наблюдение', one: [
        'Панель под текстом вставляет туда, где стоит курсор: время, фото, цитату, место, сноску.',
        'Рисунок пальцем, таблица, схема «кто с кем говорит»: всё внутри заметки.',
        'Любой блок можно передвинуть или удалить, а удаление отменить.',
        'В документе Word всё идёт в том же порядке. Схема выгружается ещё и в CSV.'],
      handyT: 'Удобно в поле', handy: [
        'Значок часов под текстом вставляет текущее время туда, где стоит курсор.',
        'Закреплённая заметка, например план интервью, стоит в блокноте первой.',
        'Кнопка «Поделиться заметкой» отправляет одну заметку документом Word.'],
      whyCorpusT: 'А дальше Corpus', whyCorpus: 'Этот маленький бесплатный блокнот создан в Corpus, платформе для социологических исследований от поля до анализа. На платформе эти заметки и фото становятся корпусом: интервью, кодирование, цитаты, статистика.',
      whyCorpusLink: 'Узнать о Corpus на moncorpus.fr',
      careT: 'Ваши заметки, ваша ответственность', care: [
        'Данные не покидают этот телефон: значит, отвечаете за них вы.',
        'Не пишите имён участников: достаточно шифра или псевдонима.',
        'Держите телефон под паролем: включите блокировку экрана. Приложение само не шифрует то, что хранит: защищает блокировка телефона.',
        'Регулярно выгружайте архив: если телефон потерян или данные браузера стёрты, всё, что не выгружено, пропадёт.'],
      setT: 'Настройки', lang: 'Язык', theme: 'Оформление', thAuto: 'Как в системе', thLight: 'Светлое', thDark: 'Тёмное',
      storage: 'Хранилище', used: 'занято на этом телефоне', persistOn: 'Хранилище защищено от автоочистки.',
      persistOff: 'Браузер может стереть данные, если не хватит места. На iPhone Safari стирает их и после семи дней без использования, если приложение не установлено. Установите приложение и чаще выгружайте архив.',
      advanced: 'Перенос на платформу Corpus', studyCode: 'Шифр исследования', studyCodePh: 'MIGR-26-FR', device: 'Имя этого устройства', devicePh: 'Телефон С.',
      wipe: 'Стереть всё на этом телефоне', wipeQ: 'Стереть ВСЕ заметки, фото и файлы блокнота на телефоне? Это необратимо.', wiped: 'Всё стёрто',
      install: 'Установить на домашний экран', installApp: 'Установить приложение', installSub: 'Бесплатно. Займёт минуту.', installPhone: 'Установить на мой телефон', installed: 'Приложение установлено.',
      later: 'Позже', close: 'Закрыть', insT: 'Установить Corpus terrain', insLead: 'Бесплатно, без регистрации. Займёт минуту.',
      iosShare: 'Нажмите «Поделиться»', iosShareSub: 'Квадрат со стрелкой, внизу экрана.', iosShareSubPad: 'Квадрат со стрелкой, вверху справа.',
      iosDots: 'Нажмите «…», затем «Поделиться»', iosDotsSub: 'Три точки рядом с адресной строкой.',
      iosAltOld: 'Нет кнопки «Поделиться»? Сначала нажмите «…», затем «Поделиться».', iosAltNew: 'Уже видите кнопку «Поделиться», квадрат со стрелкой? Нажмите её сразу.',
      iosAdd: 'Выберите «На экран “Домой”»', iosAddSub: 'Если нужно, прокрутите меню, затем нажмите «Добавить».',
      iosOpen: 'Откройте «Terrain»', iosOpenSub: 'С нового значка. В первый раз нужен интернет.',
      here: 'Кнопка здесь', hereBar: 'Кнопка в панели Safari',
      iosNote: 'На iPhone у установленного приложения своё хранилище, отдельное от Safari: сначала установите его, потом пишите.',
      iosHas: 'Вы уже писали здесь. В установленное приложение эти заметки не перейдут: сначала сделайте архив.',
      iosNoMenu: 'В меню нет пункта «На экран “Домой”»? Сначала откройте эту страницу в Safari.',
      safariT: 'Откройте эту страницу в Safari', safariLead: 'Отсюда установить приложение нельзя. Скопируйте ссылку, откройте Safari и вставьте её в адресную строку.',
      chromeT: 'Откройте эту страницу в Chrome', chromeLead: 'Отсюда установить приложение нельзя. Скопируйте ссылку, откройте Chrome и вставьте её в адресную строку.',
      copy: 'Скопировать ссылку', copied: 'Ссылка скопирована', copyFail: 'Не удалось скопировать. Выделите ссылку и скопируйте её.',
      andLead: 'Нажмите кнопку и подтвердите «Установить».', andMenu: 'Откройте меню браузера', andMenuSub: 'Три точки, вверху справа.',
      andAdd: 'Выберите «Установить приложение»', andAddSub: 'Или «Добавить на главный экран», затем подтвердите.',
      pcLead: 'Наведите камеру телефона на этот код: откроется установка.', pcBtn: 'Установить на этот компьютер', pcOr: 'Или откройте этот адрес на телефоне:',
      installedToast: 'Установлено. Откройте «Terrain» с домашнего экрана.', updated: 'Приложение обновлено',
      nextT: 'Что дальше?', nextIos: 'Нажмите «Поделиться архивом», затем «Почта», чтобы отправить себе, или «AirDrop» на Mac.', nextAndroid: 'Нажмите «Поделиться архивом», затем Gmail, Диск или Quick Share.',
      nextDl: 'Нажмите «Скачать архив»: он окажется в загрузках.', nextPc: 'На компьютере откройте ZIP-файл: документ Word на каждую заметку.',
      closeTabs: 'Закройте другие вкладки Corpus terrain, чтобы завершить обновление.', closeTabsSafe: 'Заметки в сохранности. Приложение продолжит работу само.', offline: 'Работает без сети', guide: 'Как пользоваться', about: 'Версия', free: 'Бесплатно, без регистрации',
      pkgT: 'Пакет для Corpus', pkgLead: 'Для тех, кто работает на платформе Corpus: ZIP-файл, который платформа импортирует в ваше исследование. Чтобы читать заметки на компьютере, удобнее архив в Word.',
      pkgWhat: 'Состав', pkgNew: 'Новое с прошлого пакета', pkgAll: 'Весь блокнот', pkgBuild: 'Создать пакет', pkgShare: 'Поделиться пакетом', pkgDownload: 'Скачать пакет',
      pkgReady: 'Пакет готов', pkgSkipped: 'Файлы, которые не являются ни изображением, ни аудио, в пакет не входят: они есть в архиве Word.'
    }
  };
  function nb(v) {
    if (typeof v === 'string') return v.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (Mo|MB|МБ)/g, '$1\u00a0$2');
    if (Array.isArray(v)) return v.map(nb);
    var o = {}, k; for (k in v) o[k] = nb(v[k]); return o;
  }
  T.fr = nb(T.fr);
  /* Anglais américain : le point et la virgule passent avant le guillemet fermant (tap “Share ZIP file.”). */
  function us(v) {
    if (typeof v === 'string') return v.replace(/([^…])”([.,])/g, '$1$2”');
    if (Array.isArray(v)) return v.map(us);
    var o = {}, k; for (k in v) o[k] = us(v[k]); return o;
  }
  T.en = us(T.en);
  function getLS(k, d) { try { var v = localStorage.getItem(lsKey(k)); return v === null ? d : v; } catch (e) { return d; } }
  function setLS(k, v) { try { localStorage.setItem(lsKey(k), v); } catch (e) { /* stockage refusé : l'application continue */ } }
  function delLS(k) { try { localStorage.removeItem(lsKey(k)); } catch (e) { /* idem */ } }
  /* La langue : celle choisie dans les réglages ; sinon celle de la page du site d'où l'on vient (?lang=ru) ;
     sinon la première langue du téléphone que le carnet connaît. */
  var asked = (/[?&]lang=(fr|en|ru)\b/.exec(location.search) || [])[1];
  if (asked && !getLS('ct-lang', '')) setLS('ct-lang', asked);
  var lang = getLS('ct-lang', '') || (navigator.languages || [navigator.language || 'fr']).map(function (x) { return String(x).slice(0, 2); }).filter(function (x) { return x === 'fr' || x === 'en' || x === 'ru'; })[0] || 'fr';
  if (!T[lang]) lang = 'fr';
  function t(k) { return T[lang][k] !== undefined ? T[lang][k] : T.fr[k]; }
  /* Russe : 1 заметка, 2 заметки, 5 заметок (trois formes). Français : 0 et 1 au singulier. */
  function plural(n, forms) {
    var i = n === 1 ? 0 : 1;
    if (forms.length === 3) { var a = n % 10, b = n % 100; i = (a === 1 && b !== 11) ? 0 : ((a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 1 : 2); }
    else if (lang === 'fr' && n === 0) i = 0;
    return n + '\u00a0' + forms[i];
  }
  function applyTheme() {
    var th = getLS('ct-theme', 'auto');
    if (th === 'dark' || th === 'light') document.documentElement.setAttribute('data-theme', th);
    else document.documentElement.removeAttribute('data-theme');
  }
  applyTheme();
  /* iPhone, application installée : voir .ios-app dans app.css (onglets accrochés à la vraie hauteur de l'écran). */
  if (navigator.standalone === true) document.documentElement.classList.add('ios-app');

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
  var SITE = {fr: 'https://moncorpus.fr/', en: 'https://moncorpus.fr/en/', ru: 'https://moncorpus.fr/ru/'};
  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(name) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (name === 'dots' || name === 'vdots') s.setAttribute('class', 'thick');
    ICONS[name].forEach(function (d) { var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }
  var ICONS = {
    note: ['M5 4h10l4 4v12H5z', 'M9 10h6', 'M9 14h6'],
    photo: ['M4 8h3l2-3h6l2 3h3v11H4z', 'M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
    audio: ['M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z', 'M6 12a6 6 0 0 0 12 0', 'M12 18v3'],
    document: ['M7 3h7l4 4v14H7z', 'M14 3v4h4', 'M10 13l2 2 3-4'],
    archive: ['M4 5h16v4H4z', 'M6 9v10h12V9', 'M10 13h4'],
    why: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.8.5-1.2 1-1.2 1.9', 'M12 16.8v.2'],
    plus: ['M12 5v14', 'M5 12h14'], close: ['M6 6l12 12', 'M18 6L6 18'], lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5 11h14v9H5z'],
    search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M16 16l4 4'],
    share: ['M12 15V3', 'M8 7l4-4 4 4', 'M8 11H6v10h12V11h-2'], addhome: ['M5 5h14v14H5z', 'M12 9v6', 'M9 12h6'],
    dots: ['M5.5 12h.01', 'M12 12h.01', 'M18.5 12h.01'], vdots: ['M12 5.5h.01', 'M12 12h.01', 'M12 18.5h.01'],
    install: ['M12 4v11', 'M8 11l4 4 4-4', 'M5 20h14'], down: ['M12 4v15', 'M6 13l6 6 6-6'],
    gallery: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M15.5 9.5h.01'], clip: ['M20.5 11.5l-8.6 8.6a5.6 5.6 0 0 1-7.9-7.9l8.6-8.6a3.7 3.7 0 0 1 5.3 5.3l-8.6 8.6a1.9 1.9 0 0 1-2.6-2.6l7.9-7.9'],
    pin: ['M9 4h6l-1 6 3 3H7l3-3z', 'M12 13v7'],
    clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
    quote: ['M5 7h5v6l-2 4H6l1.5-4H5z', 'M14 7h5v6l-2 4h-2l1.5-4H14z'],
    pinmap: ['M12 21s-6-5.7-6-10.5a6 6 0 1 1 12 0C18 15.3 12 21 12 21z', 'M12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
    foot: ['M4 8h8', 'M4 13h8', 'M4 18h6', 'M16.5 7l2.5-2v8'],
    up: ['M12 20V5', 'M6 11l6-6 6 6'], trash: ['M5 7h14', 'M9 7V4h6v3', 'M7 7l1 13h8l1-13'], intext: ['M4 5h16', 'M4 19h16', 'M12 8v8', 'M9 13l3 3 3-3'],
    draw: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'], eraser: ['M4 15l9-9 6 6-7 7H8z', 'M9 10l6 6', 'M12 19h8'],
    undo: ['M5 9h9a5 5 0 0 1 0 10H9', 'M9 5L5 9l4 4'], redo: ['M19 9h-9a5 5 0 0 0 0 10h5', 'M15 5l4 4-4 4'],
    table: ['M4 5h16v14H4z', 'M4 10h16', 'M4 14.5h16', 'M10 5v14'],
    net: ['M6 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', 'M18 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', 'M11 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', 'M8.4 6.5l7.2 1.2', 'M7 8.3l3 7.4', 'M16.6 10l-4.2 5.8'],
    linkto: ['M7 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M17 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M9.8 12.9l4.4-1.8'],
    copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'], check: ['M5 12.5l4.5 4.5L19 7']
  };
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var x = Array.prototype.map.call(b, function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
    return x.slice(0, 8) + '-' + x.slice(8, 12) + '-' + x.slice(12, 16) + '-' + x.slice(16, 20) + '-' + x.slice(20);
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (n) { return ('0' + n.toString(16)).slice(-2); }).join(''); }
  function sha256(buf) { return crypto.subtle.digest('SHA-256', buf).then(hex); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function localDay(iso) { var d = new Date(iso); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function localInput(iso) { var d = new Date(iso); return localDay(iso) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtTime(iso) { try { return new Date(iso).toLocaleTimeString(lang, {hour: lang === 'en' ? 'numeric' : '2-digit', minute: '2-digit'}); } catch (e) { return ''; } }
  function fmtLong(iso) {
    try { return new Date(iso).toLocaleString(lang, {day: 'numeric', month: 'long', year: 'numeric', hour: lang === 'en' ? 'numeric' : '2-digit', minute: '2-digit'}); }
    catch (e) { return iso; }
  }
  /* « 14 décembre », « December 14 », « 14 декабря » ; l'année seulement si ce n'est pas la nôtre. */
  function fmtDay(ms) {
    var d = new Date(ms), o = {day: 'numeric', month: 'long'};
    if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    try { var s = d.toLocaleDateString(lang, o); return lang === 'fr' ? s.replace(/^1 /, '1er ') : s; } catch (e) { return localDay(d.toISOString()); }
  }
  function dayLabel(day) {
    var now = new Date(), today = localDay(now.toISOString()), y = new Date(now.getTime() - 86400000);
    if (day === today) return t('today');
    if (day === localDay(y.toISOString())) return t('yesterday');
    var d = new Date(day + 'T12:00:00'), o = {weekday: 'long', day: 'numeric', month: 'long'};
    if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    var s = d.toLocaleDateString(lang, o); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function fmtSize(n) {
    var u = lang === 'ru' ? ['Б', 'КБ', 'МБ', 'ГБ'] : (lang === 'fr' ? ['o', 'ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB']);
    var i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; }
    var s = (i === 0 ? String(n) : n.toFixed(n < 10 ? 1 : 0)); if (lang !== 'en') s = s.replace('.', ',');
    return s + '\u00a0' + u[i];
  }
  function fold(s) { s = String(s || '').toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s; }
  /* Surligner ce que la recherche a trouvé : la recherche ignore la casse et les accents, on retrouve donc l'endroit dans le
     texte d'origine, lettre par lettre. Rend une liste de morceaux (texte et <mark>), ou null si q n'y est pas. */
  function marked(s, q) {
    s = String(s || ''); if (!q) return null;
    var folded = '', map = [], i, j, f;
    for (i = 0; i < s.length; i++) { f = fold(s.charAt(i)); for (j = 0; j < f.length; j++) { folded += f.charAt(j); map.push(i); } }
    var out = [], from = 0, at = folded.indexOf(q);
    while (at >= 0) {
      var a = map[at], b = map[at + q.length - 1] + 1;
      while (b < s.length && /[\u0300-\u036f]/.test(s.charAt(b))) b++;
      if (a >= from) { if (a > from) out.push(s.slice(from, a)); out.push(h('mark', {text: s.slice(a, b)})); from = b; }
      at = folded.indexOf(q, at + q.length);
    }
    if (!out.length) return null;
    if (from < s.length) out.push(s.slice(from));
    return out;
  }
  /* Le passage du texte où se trouve q : quelques mots avant, la suite après. */
  function passage(text, q) {
    var flat = String(text || '').replace(/\s+/g, ' ').trim(), at = fold(flat).indexOf(q);
    if (at < 0) return null;
    var start = at > 30 ? at - 24 : 0, sp = start ? flat.indexOf(' ', start) : -1;
    if (sp >= 0 && sp < at) start = sp + 1;
    return marked((start ? '…' : '') + flat.slice(start, start + 120), q);
  }
  var toastTimer = null, undos = [];
  /* label, fn : un bouton dans le message (« Annuler »), qui reste alors quelques secondes de plus. Les « Annuler » s'empilent :
     une seconde suppression ne fait pas perdre la première, et un message ordinaire ne fait que passer devant. */
  function toast(msg, label, fn) {
    if (label) { undos.push({msg: msg, label: label, fn: fn, until: Date.now() + 8000}); return undoToast(); }
    var old = document.querySelector('.toast'); if (old) old.remove();
    var el = h('div', {class: 'toast', role: 'status'}, h('span', {text: msg}));
    document.body.appendChild(el);
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.remove(); undoToast(); }, Math.max(2400, 60 * String(msg).length));
    return el;
  }
  function undoToast() {
    var now = Date.now(), old = document.querySelector('.toast'); if (old) old.remove();
    clearTimeout(toastTimer);
    undos = undos.filter(function (x) { return x.until > now; });
    var u = undos[undos.length - 1]; if (!u) return null;
    var el = h('div', {class: 'toast has-act', role: 'status'}, h('span', {text: u.msg}),
      h('button', {type: 'button', class: 'toast-act', onclick: function () {
        undos = undos.filter(function (x) { return x !== u; });
        /* Les suppressions plus anciennes restent offertes encore quelques secondes. */
        undos.forEach(function (x) { x.until = Math.max(x.until, Date.now() + 6000); });
        el.remove(); u.fn();
        if (!document.querySelector('.toast')) undoToast();
      }}, u.label));
    document.body.appendChild(el);
    toastTimer = setTimeout(undoToast, u.until - now + 30);
    return el;
  }
  function dropUndos() { undos = []; var act = document.querySelector('.toast.has-act'); if (act) act.remove(); }
  function fail(e) { toast(t('error')); if (window.console) console.error(e); }

  /* ------------------------------------------------------------------ base locale
     Version 2 (application 0.2.0) : une entrée = une note avec titre, date choisie, texte, lieu, enquête et pièces
     jointes (att). Les éléments de la version 1 (0.1.x : un élément par photo, audio ou document) sont convertis
     sur place ; leurs fichiers gardent leur clé, donc rien n'est recopié. */
  function upgrade1(it, folder) {
    if (it.v === 2) return it;
    var o = {v: 2, id: it.id, type: it.type || 'note', created_at: it.created_at, updated_at: it.updated_at || null,
             title: '', text: '', place: it.place || '', folder: folder || '', att: [],
             kind: it.kind || 'observation', link: it.link || '', people: it.people || 'unknown', doc_type: it.doc_type || 'other',
             exported_at: it.exported_at || null, archived_at: null};
    if (o.type === 'note') o.text = it.text || '';
    else {
      o.title = it.caption || '';
      o.note_id = uuid();
      if (it.file) o.att.push({id: it.id, kind: o.type === 'audio' ? 'audio' : 'photo', name: it.file.name || '', mime: it.file.mime || '',
                               size: it.file.size || 0, sha256: it.file.sha256 || '', captured_at: it.file.captured_at || null,
                               width: it.file.width || 0, height: it.file.height || 0, thumb: it.thumb || ''});
    }
    return o;
  }
  var dbPromise = null, dbNow = null;
  function db() {
    if (!dbPromise) dbPromise = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 2);
      r.onupgradeneeded = function (ev) {
        var d = r.result;
        if (ev.oldVersion < 1) { d.createObjectStore('items', {keyPath: 'id'}); d.createObjectStore('files', {keyPath: 'id'}); }
        if (ev.oldVersion === 1) {
          var folder = getLS('ct-study-title', '') || '';
          r.transaction.objectStore('items').openCursor().onsuccess = function (e) {
            var c = e.target.result; if (!c) return;
            c.update(upgrade1(c.value, folder)); c.continue();
          };
        }
      };
      r.onsuccess = function () {
        dbNow = r.result;
        var held = document.querySelector('.blocked'); if (held) held.remove();
        r.result.onversionchange = function () { r.result.close(); }; res(r.result);
      };
      r.onerror = function () { rej(r.error); };
      /* Un autre onglet garde l'ancienne base ouverte : on attend qu'il se ferme, puis on recharge. */
      r.onblocked = function () {
        if (document.querySelector('.blocked')) return;
        document.getElementById('app').appendChild(h('section', {class: 'blocked card', role: 'alert'}, h('h2', null, 'Corpus terrain'), h('p', null, t('closeTabs')), h('p', {class: 'note', text: t('closeTabsSafe')})));
      };
    });
    return dbPromise;
  }
  function run(stores, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(stores, mode), out;
        tx.oncomplete = function () { res(out ? out.result : undefined); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
        try { out = fn(tx); } catch (err) { try { tx.abort(); } catch (e2) { /* déjà annulée */ } rej(err); }
      });
    });
  }
  function allItems() {
    return run(['items'], 'readonly', function (tx) { return tx.objectStore('items').getAll(); })
      .then(function (xs) { return xs.map(function (x) { return upgrade1(x, ''); }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : (a.created_at > b.created_at ? -1 : 0); }); });
  }
  function getItem(id) { return run(['items'], 'readonly', function (tx) { return tx.objectStore('items').get(id); }).then(function (x) { return x ? upgrade1(x, '') : x; }); }
  function getFile(id) { return run(['files'], 'readonly', function (tx) { return tx.objectStore('files').get(id); }); }
  function putItem(item) { return run(['items'], 'readwrite', function (tx) { tx.objectStore('items').put(item); }); }
  /* La note et ses nouveaux fichiers s'écrivent ensemble : jamais de fichier sans note, ni de note qui cite un fichier absent. */
  function putEntry(item, files) {
    return run(['items', 'files'], 'readwrite', function (tx) { tx.objectStore('items').put(item); files.forEach(function (f) { tx.objectStore('files').put(f); }); });
  }
  /* Deux fenêtres sur la même note : avant d'écrire, on relit la note dans la même transaction et on ne remplace que ce que
     cette fenêtre a changé depuis sa dernière lecture (base). Le reste, et les pièces jointes ajoutées ailleurs, est gardé. */
  var FIELDS = ['type', 'title', 'place', 'folder', 'created_at', 'kind', 'link', 'people', 'doc_type', 'pinned', 'note_id'], BODY = ['text', 'blocks', 'foot', 'foot_off'];
  function same(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function bodyOf(x) { return BODY.map(function (k) { return x[k] === undefined ? null : x[k]; }); }
  function attIndex(list) { var o = {}; (list || []).forEach(function (a) { o[a.id] = a; }); return o; }
  function attSame(a, b) { return !!a && !!b && a.sha256 === b.sha256 && a.size === b.size && a.name === b.name; }
  /* Rend {item : la note à écrire, write : faut-il écrire}. */
  function merge3(cur, base, mine) {
    if (!cur) return base ? {item: mine, write: false, deleted: true} : {item: mine, write: true};   /* supprimée dans une autre fenêtre : elle le reste */
    cur = upgrade1(cur, '');
    var out = {}, k, touched = false, moved = false, b = base || {att: []};
    for (k in cur) out[k] = cur[k];
    function take(f) { if (mine[f] === undefined) delete out[f]; else out[f] = mine[f]; moved = true; }
    FIELDS.forEach(function (f) { if (!same(mine[f], b[f]) && !same(mine[f], cur[f])) { take(f); if (f !== 'pinned') touched = true; } });
    if (!same(bodyOf(mine), bodyOf(b)) && !same(bodyOf(mine), bodyOf(cur))) { BODY.forEach(take); touched = true; }
    var inBase = attIndex(b.att), inMine = attIndex(mine.att), inCur = attIndex(cur.att);
    out.att = (cur.att || []).filter(function (a) { if (inBase[a.id] && !inMine[a.id]) { touched = moved = true; return false; } return true; })
      .map(function (a) { var m = inMine[a.id]; if (m && !attSame(m, inBase[a.id]) && !attSame(m, a)) { touched = moved = true; return m; } return a; });
    (mine.att || []).forEach(function (a) { if (!inCur[a.id] && !inBase[a.id]) { out.att.push(a); touched = moved = true; } });
    if (touched) { out.updated_at = (mine.updated_at || '') > (cur.updated_at || '') ? mine.updated_at : cur.updated_at; out.archived_at = null; out.exported_at = null; }
    if (moved) out.rev = (Number(cur.rev) || 0) + 1;
    return {item: out, write: moved};
  }
  /* Un fichier choisi est confié à la base à l'instant même, tel quel (clé « in:… » du magasin des fichiers), avant d'être lu,
     nettoyé et réduit : si la page se ferme dans la seconde, adoptUnsaved le reprend au lancement suivant. */
  var INTAKE = 'in:', picSeq = 0, picLatest = {};
  function intakePut(rec) {
    if (!dbNow) return false;
    try {
      var tx = dbNow.transaction(['files'], 'readwrite'), r = tx.objectStore('files').put(rec);
      r.onerror = function (ev) { ev.preventDefault(); }; tx.onabort = tx.onerror = function () { /* pas de place : le fichier suit le chemin ordinaire */ };
      if (tx.commit) tx.commit();
      return true;
    } catch (e) { return false; }
  }
  function intakeDrop(key) { return run(['files'], 'readwrite', function (tx) { tx.objectStore('files').delete(key); }).catch(function () {}); }
  function saveItem(mine, base, files, drop) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(['items', 'files'], 'readwrite'), st = tx.objectStore('items'), got = null, bad = null;
        tx.oncomplete = function () { res(got); };
        tx.onerror = tx.onabort = function () { rej(bad || tx.error || new Error('abort')); };
        try {
          var r = st.get(mine.id);
          r.onsuccess = function () {
            try {
              var m = merge3(r.result, base, mine); got = m.item;
              if (m.deleted) { bad = new Error('deleted'); bad.deleted = true; tx.abort(); return; }
              if (m.write || (files && files.length)) st.put(got);
              (files || []).forEach(function (f) { tx.objectStore('files').put(f); });
              (drop || []).forEach(function (k) { tx.objectStore('files').delete(k); });
            } catch (err) { bad = err; try { tx.abort(); } catch (e2) { rej(err); } }
          };
        } catch (err) { bad = err; try { tx.abort(); } catch (e2) { /* déjà annulée */ } rej(err); }
      });
    });
  }
  /* Filet de sécurité : ce qui n'a pas eu le temps d'atteindre la base (page rechargée ou fermée dans la demi-seconde, stockage
     plein) est gardé dans localStorage, puis repris au lancement suivant, avant tout affichage. */
  var UNSAVED = 'ct-unsaved:', UNSAVED_PIC = 'ct-unsavedpic:';
  /* Les fenêtres se préviennent quand une note est écrite : celle qui l'affiche sans y toucher la relit. */
  var wire = null; try { wire = new BroadcastChannel(lsKey('ct-notes')); } catch (e) { wire = null; }
  function lsKeys(prefix) {
    var out = [], p = lsKey(prefix), i;
    try { for (i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(p) === 0) out.push(prefix + k.slice(p.length)); } } catch (e) { /* stockage refusé */ }
    return out;
  }
  function plain(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function dropPics(note) { lsKeys(UNSAVED_PIC).forEach(function (k) { if (k.indexOf(UNSAVED_PIC + note + ':') === 0) delLS(k); }); }
  /* Le brouillon d'une note, s'il a la forme que l'application écrit ; sinon rien. */
  function draftOf(key) {
    var d = null; try { d = JSON.parse(getLS(key, 'null')); } catch (e) { d = null; }
    if (!plain(d) || !plain(d.mine) || typeof d.mine.id !== 'string' || !d.mine.id || typeof d.mine.updated_at !== 'string') return null;
    if (!plain(d.base)) d.base = null;
    d.mine.att = []; if (d.base) d.base.att = [];
    return d;
  }
  function adoptUnsaved() {
    var chain = Promise.resolve();
    lsKeys(UNSAVED).forEach(function (key) {
      var d = draftOf(key);
      if (!d) { delLS(key); return; }
      chain = chain.then(function () { return getItem(d.mine.id); }).then(function (cur) {
        if (!cur) {
          /* note supprimée entre-temps, brouillon vide ou incomplet : rien à reprendre */
          if (d.base || isEmpty(d.mine) || !d.mine.v || typeof d.mine.created_at !== 'string') return null;
          return saveItem(d.mine, null, []);
        }
        if ((cur.updated_at || '') > d.mine.updated_at) {
          /* La note a été modifiée après ce brouillon (autre fenêtre) : elle fait foi, sauf là où elle n'a pas bougé depuis la base du brouillon. */
          if (!d.base) return null;
          var mine = clone(cur), took = false;
          FIELDS.forEach(function (f) {
            if (same(d.mine[f], d.base[f]) || !same(cur[f], d.base[f])) return;
            if (d.mine[f] === undefined) delete mine[f]; else mine[f] = d.mine[f];
            took = true;
          });
          if (!same(bodyOf(d.mine), bodyOf(d.base)) && same(bodyOf(cur), bodyOf(d.base))) {
            BODY.forEach(function (f) { if (d.mine[f] === undefined) delete mine[f]; else mine[f] = d.mine[f]; });
            took = true;
          }
          if (!took) return null;
          mine.updated_at = new Date().toISOString();
          return saveItem(mine, cur, []);
        }
        return saveItem(d.mine, d.base, []);
      }).then(function () { delLS(key); }, function (err) { if (err && err.deleted) delLS(key); /* sinon pas de place : le brouillon attend */ });
    });
    chain = chain.then(function () {
      return run(['files'], 'readonly', function (tx) { return tx.objectStore('files').getAll(IDBKeyRange.bound(INTAKE, INTAKE + '\uffff')); });
    }).then(function (recs) {
      var inner = Promise.resolve();
      (recs || []).forEach(function (rec) {
        inner = inner.then(function () {
          if (!rec.file || !rec.note || !rec.att) return intakeDrop(rec.id);
          return ingest(rec.file, rec.att).then(function (got) {
            return getItem(rec.note).then(function (cur) {
              var mine = {}, k;
              if (cur && cur.att.some(function (a) { return a.id === rec.att; })) return intakeDrop(rec.id);
              if (cur) { for (k in cur) mine[k] = cur[k]; } else { mine = blank(rec.type || 'note'); mine.id = rec.note; }
              mine.att = mine.att.concat([got.att]); mine.updated_at = new Date().toISOString();
              return saveItem(mine, cur || null, got.files, [rec.id]);
            });
          }, function () { return intakeDrop(rec.id); });
        }).catch(function () { /* pas de place : le fichier attend le prochain lancement */ });
      });
      return inner;
    }).catch(function () {});
    lsKeys(UNSAVED_PIC).forEach(function (key) {
      var d = null; try { d = JSON.parse(getLS(key, 'null')); } catch (e) { d = null; }
      var more = plain(d) && plain(d.more) ? d.more : null;
      var okNet = !!more && hasNet(more) && more.net.nodes.length > 0 && more.net.nodes.every(function (n) { return plain(n) && typeof n.x === 'number' && typeof n.y === 'number'; }) && more.net.links.every(plain);
      var okDraw = !!more && Array.isArray(more.strokes) && more.strokes.length > 0 && more.strokes.every(function (st) { return plain(st) && Array.isArray(st.p) && st.p.length >= 2 && st.p.every(function (v) { return typeof v === 'number'; }); });
      if (!more || typeof d.note !== 'string' || !d.note || typeof d.id !== 'string' || !d.id || !(okNet || okDraw)) { delLS(key); return; }
      chain = chain.then(function () { return getItem(d.note); }).then(function (cur) {
        var prev = cur ? cur.att.filter(function (a) { return a.id === d.id; })[0] : null;
        return makePicture(d.id, prev, function (c) { if (okNet) netPaint(c, d.more.net); else paintPaper(c, d.more.strokes); }, d.more, d.name).then(function (got) {
          var base = cur, mine;
          if (!cur) { mine = blank('note'); mine.id = d.note; base = null; } else mine = clone(cur);
          mine.att = mine.att.filter(function (a) { return a.id !== d.id; }).concat([got.att]);
          mine.updated_at = new Date().toISOString();
          var bl = Array.isArray(mine.blocks) ? mine.blocks : (mine.text ? [{id: bid(), type: 'text', text: mine.text}] : []);
          if (!bl.some(function (b) { return b.att === d.id; })) { mine.blocks = bl.concat([{id: bid(), type: 'photo', att: d.id}]); mine.text = flat(mine.blocks, mine.foot, mine.foot_off); }
          return saveItem(mine, base, got.files);
        });
      }).then(function () { delLS(key); }, function (err) { if (err && err.deleted) delLS(key); });
    });
    return chain.catch(function () {});
  }
  function delFiles(ids) { return run(['files'], 'readwrite', function (tx) { ids.forEach(function (id) { tx.objectStore('files').delete(id); tx.objectStore('files').delete(id + '/m'); }); }); }
  function delEntry(e) {
    return run(['items', 'files'], 'readwrite', function (tx) {
      tx.objectStore('items').delete(e.id);
      (e.att || []).forEach(function (a) { tx.objectStore('files').delete(a.id); tx.objectStore('files').delete(a.id + '/m'); });
    });
  }
  function wipeAll() {
    return run(['items', 'files'], 'readwrite', function (tx) { tx.objectStore('items').clear(); tx.objectStore('files').clear(); });
  }
  /* Fichiers restés sans note (application fermée pendant un ajout) : on les retire au démarrage. */
  function sweep() {
    /* Une seule transaction sur les deux magasins : un autre onglet qui ajoute une photo au même moment n'est pas touché. */
    return run(['items', 'files'], 'readwrite', function (tx) {
      var items = tx.objectStore('items').getAll(), files = tx.objectStore('files'), keys = files.getAllKeys();
      keys.onsuccess = function () {
        var used = {};
        (items.result || []).forEach(function (e) {
          if (e.v === 2) (e.att || []).forEach(function (a) { used[a.id] = 1; }); else used[e.id] = 1;
          /* Un bloc de la note cite le fichier : il est gardé, même si la liste des pièces jointes ne le cite plus. */
          if (Array.isArray(e.blocks)) e.blocks.forEach(function (b) { if (b && b.att) used[b.att] = 1; });
        });
        keys.result.forEach(function (k) { if (String(k).indexOf(INTAKE) !== 0 && !used[String(k).replace(/\/m$/, '')]) files.delete(k); });
      };
    }).catch(function () { /* le ménage peut attendre */ });
  }
  function askPersist() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); }

  /* ------------------------------------------------------------------ photos
     Un JPEG garde ses pixels : on retire seulement les blocs de métadonnées (EXIF avec GPS et modèle, XMP, IPTC,
     commentaires) et tout ce qui suit la fin de l'image. L'orientation est conservée dans un EXIF minimal.
     Les autres formats sont réencodés en JPEG, ce qui retire aussi leurs métadonnées. */
  function exifOrientation(u8, start, len) {
    try {
      if (len < 14 || u8[start] !== 0x45 || u8[start + 1] !== 0x78 || u8[start + 2] !== 0x69 || u8[start + 3] !== 0x66) return 0;
      var dv = new DataView(u8.buffer, u8.byteOffset + start + 6, len - 6), le = dv.getUint16(0) === 0x4949;
      var off = dv.getUint32(4, le), n = dv.getUint16(off, le), i;
      for (i = 0; i < n; i++) { var p = off + 2 + i * 12; if (dv.getUint16(p, le) === 0x0112) return dv.getUint16(p + 8, le); }
    } catch (e) { /* EXIF abîmé : pas d'orientation */ }
    return 0;
  }
  function stripJpeg(u8) {
    if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
    var parts = [], pos = 2, n = u8.length, orientation = 0, ended = false;
    while (pos + 1 < n) {
      if (u8[pos] !== 0xFF) return null;
      var m = u8[pos + 1];
      if (m === 0xFF) { pos++; continue; }
      if (m === 0xD9) { ended = true; break; }
      if ((m >= 0xD0 && m <= 0xD7) || m === 0x01) { parts.push(u8.subarray(pos, pos + 2)); pos += 2; continue; }
      if (pos + 3 >= n) return null;
      var len = (u8[pos + 2] << 8) | u8[pos + 3], end = pos + 2 + len;
      if (len < 2 || end > n) return null;
      if (m === 0xDA) {
        var i = end;
        while (i + 1 < n) {
          if (u8[i] === 0xFF) { var x = u8[i + 1]; if (x !== 0x00 && !(x >= 0xD0 && x <= 0xD7) && x !== 0xFF) break; }
          i++;
        }
        if (i + 1 >= n) return null;
        parts.push(u8.subarray(pos, i)); pos = i; continue;
      }
      var keep = true;
      if (m === 0xE1) { keep = false; if (!orientation) orientation = exifOrientation(u8, pos + 4, len - 2); }
      else if (m === 0xE2) keep = len > 14 && String.fromCharCode.apply(null, u8.subarray(pos + 4, pos + 15)) === 'ICC_PROFILE';
      else if (m >= 0xE3 && m <= 0xEF && m !== 0xEE) keep = false;
      else if (m === 0xFE) keep = false;
      if (keep) parts.push(u8.subarray(pos, end));
      pos = end;
    }
    if (!ended || !parts.length) return null;
    var head = [new Uint8Array([0xFF, 0xD8])];
    if (orientation >= 2 && orientation <= 8) {
      head.push(new Uint8Array([0xFF, 0xE1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08,
                                0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]));
    }
    var all = head.concat(parts, [new Uint8Array([0xFF, 0xD9])]), total = 0;
    all.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total), at = 0;
    all.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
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
  function free(c) { c.width = c.height = 0; }
  /* Rend {buf : l'original sans métadonnées, med : copie réduite pour Word, thumb : vignette, width, height}. */
  function processImage(file) {
    return readAs(file).then(function (raw) {
      var clean = stripJpeg(new Uint8Array(raw));
      var source = clean ? new Blob([clean], {type: 'image/jpeg'}) : file;
      return decode(source).catch(function (e) { if (!clean) throw e; clean = null; return decode(file); }).then(function (src) {
        var out = {width: src.width, height: src.height};
        var small = draw(src, 360); out.thumb = small.toDataURL('image/jpeg', 0.7); free(small);
        var mid = draw(src, 1600); out.mw = mid.width; out.mh = mid.height;
        return canvasBuf(mid, 0.82).then(function (med) {
          free(mid); out.med = med;
          if (clean) { out.buf = clean.buffer; return out; }
          /* Pas un JPEG lisible tel quel (PNG, WebP…) : réencodage, 4096 px au plus pour tenir dans la mémoire d'un téléphone. */
          var big = draw(src, 4096); out.width = big.width; out.height = big.height;
          return canvasBuf(big, 0.92).then(function (buf) { free(big); out.buf = buf; return out; });
        }).then(function (o) { if (src.close) src.close(); return o; });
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
  var ENC = new TextEncoder();
  function utf8(s) { return ENC.encode(s); }
  /* Les gros fichiers passent tout de suite dans un Blob : le navigateur peut alors les sortir de la mémoire. */
  function Zip(inMemory) { this.inMemory = !!inMemory; this.parts = []; this.pending = 0; this.central = []; this.csize = 0; this.offset = 0; this.count = 0; this.now = dosTime(new Date()); }
  Zip.prototype.add = function (path, data) {
    var name = utf8(path), crc = crc32(data), now = this.now;
    var lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, now.time, true); lh.setUint16(12, now.date, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    this.parts.push(new Uint8Array(lh.buffer), name, data);
    var ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, now.time, true); ch.setUint16(14, now.date, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, this.offset, true);
    this.central.push(new Uint8Array(ch.buffer), name); this.csize += 46 + name.length;
    this.offset += 30 + name.length + data.length; this.count++;
    this.pending += data.length;
    if (!this.inMemory && this.pending > 8 * 1024 * 1024) { this.parts = [new Blob(this.parts)]; this.pending = 0; }
  };
  Zip.prototype.tail = function () {
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, this.count, true); end.setUint16(10, this.count, true);
    end.setUint32(12, this.csize, true); end.setUint32(16, this.offset, true);
    return this.parts.concat(this.central, [new Uint8Array(end.buffer)]);
  };
  Zip.prototype.blob = function (type) { return new Blob(this.tail(), {type: type || 'application/zip'}); };
  Zip.prototype.bytes = function () {
    var all = this.tail(), total = 0, at = 0;
    all.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total);
    all.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  };

  /* ------------------------------------------------------------------ noms de fichiers sûrs (Windows, macOS) */
  function safeName(s, max) {
    s = String(s || ''); if (s.normalize) s = s.normalize('NFC');
    s = s.replace(/[\u0000-\u001f\u007f-\u009f<>:"\/\\|?*]/g, ' ').replace(/[\u00a0\u202f\u2000-\u200f\u2028\u2029\ufeff]/g, ' ')
      .replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
    var chars = Array.from ? Array.from(s) : s.split('');
    if (chars.length > max) s = chars.slice(0, max).join('');
    s = s.replace(/[. ]+$/, '').trim();
    if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s)) s = '_' + s;
    return s;
  }
  function Names() { this.seen = {}; }
  Names.prototype.take = function (dir, base, ext) {
    var n = 1, path;
    for (;;) {
      path = dir + base + (n > 1 ? ' (' + n + ')' : '') + (ext ? '.' + ext : '');
      if (!this.seen[path.toLowerCase()]) break;
      n++;
    }
    this.seen[path.toLowerCase()] = 1;
    return path;
  };
  var EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
             'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/3gpp': '3gp', 'audio/amr': 'amr', 'video/mp4': 'mp4'};
  function extOf(a) {
    if (a.kind === 'photo') return a.mime === 'image/png' ? 'png' : 'jpg';
    var m = /\.([A-Za-z0-9]{1,5})$/.exec(a.name || ''); if (m) return m[1].toLowerCase();
    return EXT[a.mime] || 'bin';
  }
  function titleOf(e) {
    if (e.title && e.title.trim()) return e.title.trim();
    var line = (e.text || '').replace(/\s+/g, ' ').trim();
    if (line) { var words = line.split(' ').slice(0, 8).join(' '); return words.length > 60 ? words.slice(0, 60) : words; }
    return T[lang].types[e.type] || t('untitled');
  }

  /* ------------------------------------------------------------------ la note en blocs (0.3.0)
     Une note est une suite de blocs : du texte, et entre les morceaux de texte une photo, une citation, un lieu…
     « blocks » ne s'écrit que si la note en a besoin ; « text » garde toujours toute la note en une seule chaîne
     (recherche, paquet, versions précédentes). Si « text » ne correspond plus à « blocks », c'est qu'une version
     précédente a modifié la note : son texte fait foi, et les blocs qui ne sont pas du texte sont gardés à la suite. */
  var bseq = 0;
  function bid() { bseq++; return 'b' + Date.now().toString(36) + bseq.toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function flat(blocks, foot, loose) {
    var out = [];
    (blocks || []).forEach(function (b) {
      if (b.type === 'text') out.push(b.text || '');
      else if (b.type === 'quote') { if ((b.text || '').trim() || (b.who || '').trim()) out.push('“' + (b.text || '') + '”' + ((b.who || '').trim() ? ' (' + b.who.trim() + ')' : '')); }
      else if (b.type === 'place') { if ((b.text || '').trim()) out.push('@ ' + b.text.trim()); }
      else if (b.type === 'table') { if (tableRows(b).some(function (r) { return r.join('').trim(); })) tableRows(b).forEach(function (r) { out.push(r.join('\t')); }); }
    });
    (foot || []).forEach(function (f, i) { out.push('[' + (i + 1) + '] ' + (f.text || '')); });
    /* Notes qui ont perdu leur appel dans le texte : gardées, sans numéro. */
    (loose || []).forEach(function (f) { out.push('[*] ' + (f.text || '')); });
    return out.join('\n');
  }
  var IN_TEXT = {text: 1, quote: 1, place: 1}, MAX_COLS = 8, MAX_ROWS = 40;
  /* Les lignes d'un tableau, toutes de la même largeur, quoi que contienne la note enregistrée. */
  function tableRows(b) {
    var rows = Array.isArray(b.rows) ? b.rows.filter(Array.isArray) : [], n = 1;
    rows.forEach(function (r) { n = Math.max(n, r.length); });
    if (!rows.length) rows = [[]];
    return rows.map(function (r) { var out = [], i; for (i = 0; i < n; i++) out.push(r[i] === undefined || r[i] === null ? '' : String(r[i]).replace(/[\t\n\r]+/g, ' ')); return out; });
  }
  function blocksOf(e) {
    var bl = Array.isArray(e.blocks) ? e.blocks : null, has = {}, out;
    (e.att || []).forEach(function (a) { has[a.id] = 1; });
    function ok(b) { return !!b && typeof b === 'object' && typeof b.type === 'string' && (!b.att || has[b.att]); }
    var feet = Array.isArray(e.foot) ? e.foot : [], off = Array.isArray(e.foot_off) ? e.foot_off : [];
    if (bl && flat(bl, feet, off) === String(e.text || '')) out = {blocks: clone(bl.filter(ok)), foot: clone(feet), loose: clone(off)};
    else {
      /* Le texte a été modifié par une version précédente. Un tableau y figure déjà, ligne par ligne : on le remet à cette
         place au lieu de le montrer deux fois. Les autres blocs sans texte (photos) suivent à la fin. */
      var rest = String(e.text || ''), tail = [];
      out = {blocks: [], foot: [], loose: []};
      if (bl) bl.forEach(function (b) {
        if (!ok(b) || IN_TEXT[b.type]) return;
        var c = clone(b), at = -1, needle = '';
        delete c.mid;
        if (b.type === 'table') { needle = tableRows(b).map(function (r) { return r.join('\t'); }).join('\n'); if (needle.trim()) at = lineFind(rest, needle); }
        if (at < 0) { tail.push(c); return; }
        out.blocks.push({type: 'text', text: rest.slice(0, Math.max(0, at - 1))}, c);
        rest = rest.slice(at + needle.length + 1);
      });
      out.blocks.push({type: 'text', text: rest}); out.blocks = out.blocks.concat(tail);
    }
    out.blocks.forEach(function (b) { if (!b.id) b.id = bid(); if (b.type === 'text') b.text = String(b.text || ''); });
    function feetOf(list) { list = list.filter(function (f) { return !!f && typeof f === 'object'; }); list.forEach(function (f) { if (!f.id) f.id = bid(); f.text = String(f.text || ''); }); return list; }
    out.foot = feetOf(out.foot); out.loose = feetOf(out.loose);
    out.bind = binds(out.blocks, out.foot.length);
    return out;
  }
  /* Où se trouve needle dans hay, en lignes entières ; -1 sinon. */
  function lineFind(hay, needle) {
    var k = hay.indexOf(needle);
    while (k >= 0) {
      if ((k === 0 || hay.charAt(k - 1) === '\n') && (k + needle.length === hay.length || hay.charAt(k + needle.length) === '\n')) return k;
      k = hay.indexOf(needle, k + 1);
    }
    return -1;
  }
  /* Les appels de note : [{b : bloc de texte, at, len, n : numéro de la note}]. La note enregistre la position de chaque appel
     (« marks » du bloc) : un « [1] » tapé à la main n'est donc jamais pris pour un appel. Une note enregistrée sans positions
     (ou dont les positions ne tombent plus sur les bons numéros) est lue comme avant : la première fois que « [n] » paraît. */
  function binds(blocks, count) {
    var out = [], n = 0, good = true, seen = {};
    if (!count) return out;
    blocks.forEach(function (b) {
      if (b.type !== 'text' || !good) return;
      (Array.isArray(b.marks) ? b.marks : []).forEach(function (at) {
        var lab = '[' + (n + 1) + ']';
        if (typeof at === 'number' && b.text.substr(at, lab.length) === lab) { n++; out.push({b: b, at: at, len: lab.length, n: n}); } else good = false;
      });
    });
    if (good && n === count) return out;
    out = [];
    blocks.forEach(function (b) { if (b.type === 'text') footMarks(b.text, count, seen, function (at, len, k) { out.push({b: b, at: at, len: len, n: k}); }); });
    return out;
  }
  /* Les appels de note dans un texte : « [n] », n de 1 au nombre de notes, la première fois que n paraît. */
  function footMarks(text, count, seen, each) {
    var re = /\[(\d{1,3})\]/g, m;
    while ((m = re.exec(text))) { var n = Number(m[1]); if (n >= 1 && n <= count && !seen[n]) { seen[n] = 1; each(m.index, m[0].length, n); } }
  }

  /* ------------------------------------------------------------------ dessin
     La feuille fait toujours 1200 × 900 points : les traits se gardent dans ces coordonnées, l'écran ne fait que l'agrandir ou
     la réduire. Un trait : {c : numéro de couleur, w : épaisseur, e : 1 pour la gomme, p : [x0, y0, x1, y1…]}. */
  var PAPER = {w: 1200, h: 900}, PENS = ['#1a1917', '#2546a8', '#b02a20', '#2f6f4c', '#c97a00'], WIDTHS = [4, 9, 18];
  function strokePath(ctx, s) {
    var p = s.p || [], n = p.length >> 1, i;
    if (!n) return;
    ctx.strokeStyle = ctx.fillStyle = s.e ? '#ffffff' : (PENS[s.c] || PENS[0]); ctx.lineWidth = s.w || WIDTHS[0]; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    if (n === 1) { ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, 2 * Math.PI); ctx.fill(); return; }
    ctx.moveTo(p[0], p[1]);
    /* Ligne lissée : chaque point sert de contrôle, la courbe passe par les milieux. */
    for (i = 1; i < n - 1; i++) ctx.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2);
    ctx.lineTo(p[2 * n - 2], p[2 * n - 1]); ctx.stroke();
  }
  function paintPaper(c, strokes) {
    var ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    strokes.forEach(function (s) { strokePath(ctx, s); });
  }
  /* Schéma : des points nommés et des liens, sur un champ de 600 × 450 ; l'image (PNG) fait le double. */
  var NET = {w: 600, h: 450, max: 40}, NET_INK = '#1a1917', NET_DOT = '#2546a8', NET_LINE = '#5c5852';
  function netNode(net, id) { return net.nodes.filter(function (n) { return n.id === id; })[0] || null; }
  function netName(net, n) { return String(n.label || '').trim() || 'P' + (net.nodes.indexOf(n) + 1); }
  function netPaint(c, net) {
    var ctx = c.getContext('2d'), k = c.width / NET.w;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.save(); ctx.scale(k, k); ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    function label(text, x, y, size, ink) {
      if (!text) return;
      ctx.font = '500 ' + size + 'px Onest, "Segoe UI", Roboto, Arial, sans-serif'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.strokeText(text, x, y); ctx.fillStyle = ink || NET_INK; ctx.fillText(text, x, y);
    }
    net.links.forEach(function (l) {
      var a = netNode(net, l.a), b = netNode(net, l.b); if (!a || !b) return;
      ctx.strokeStyle = NET_LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    net.links.forEach(function (l) { var a = netNode(net, l.a), b = netNode(net, l.b); if (a && b) label(String(l.label || ''), (a.x + b.x) / 2, (a.y + b.y) / 2 - 7, 18); });
    net.nodes.forEach(function (n) { ctx.fillStyle = NET_DOT; ctx.beginPath(); ctx.arc(n.x, n.y, 13, 0, 2 * Math.PI); ctx.fill(); });
    /* Un point sans nom porte le même « P3 » que dans le fichier CSV, en plus pâle. */
    net.nodes.forEach(function (n) { label(netName(net, n), n.x, n.y + 36, 21, String(n.label || '').trim() ? NET_INK : NET_LINE); });
    ctx.restore();
  }
  /* « Qui avec qui » : une ligne par lien, lisible par un tableur et par la plateforme Corpus (source, target, label). */
  function netCsv(net) {
    function cell(v) {
      v = String(v === undefined || v === null ? '' : v);
      /* Un texte qui commence par = + - @ serait pris pour une formule par un tableur : une apostrophe le désarme. */
      if (/^[=+\-@\t\r]/.test(v)) v = '\'' + v;
      return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }
    var rows = ['source,target,label'], tied = {};
    net.links.forEach(function (l) {
      var a = netNode(net, l.a), b = netNode(net, l.b);
      if (a && b) { tied[a.id] = tied[b.id] = 1; rows.push([cell(netName(net, a)), cell(netName(net, b)), cell(l.label)].join(',')); }
    });
    /* Un point sans lien : une ligne dont la cible est vide, pour qu'il ne disparaisse pas du tableau. */
    net.nodes.forEach(function (n) { if (!tied[n.id]) rows.push(cell(netName(net, n)) + ',,'); });
    /* La marque UTF-8 en tête : sans elle, Excel affiche les accents et le cyrillique en caractères illisibles. */
    return net.nodes.length ? '\ufeff' + rows.join('\r\n') + '\r\n' : '';
  }
  function hasNet(a) { return !!a && !!a.net && Array.isArray(a.net.nodes) && Array.isArray(a.net.links); }
  /* « 2 points, 1 lien » ; et la description du schéma pour qui ne le voit pas : « Schéma : 2 points, 1 lien : A, B ». */
  function netCount(net) { return plural(net.nodes.length, t('nPts')) + ', ' + plural(net.links.length, t('nLinks')); }
  function netAlt(net) {
    var s = t('aNet') + colon() + netCount(net), names = net.nodes.map(function (n) { return netName(net, n); }).join(', ');
    if (names) s += colon() + names;
    return s.length > 120 ? s.slice(0, 119).replace(/[,\s]+$/, '') + '…' : s;
  }
  function pngBuf(c) {
    return new Promise(function (res, rej) { c.toBlob(function (b) { if (!b) { rej(new Error('png')); return; } readAs(b).then(res, rej); }, 'image/png'); });
  }
  /* Un dessin (ou un schéma) devient une pièce jointe : le PNG sur fond blanc, une copie JPEG pour Word, une vignette, et dans
     « more » ce qu'il faut pour le rouvrir (les traits, ou les points et les liens). prev : la pièce jointe qu'il remplace. */
  function makePicture(id, prev, paint, more, name) {
    var c = document.createElement('canvas'); c.width = PAPER.w; c.height = PAPER.h; paint(c);
    return pngBuf(c).then(function (buf) {
      var small = draw(c, 720), thumb = small.toDataURL('image/jpeg', 0.82); free(small);
      return canvasBuf(c, 0.9).then(function (med) {
        free(c);
        return sha256(buf).then(function (digest) {
          var att = {id: id, kind: 'photo', name: (prev && prev.name) || name + '.png', mime: 'image/png', size: buf.byteLength, sha256: digest,
                     captured_at: (prev && prev.captured_at) || new Date().toISOString(), width: PAPER.w, height: PAPER.h, thumb: thumb}, k;
          for (k in more) att[k] = more[k];
          return {att: att, files: [{id: id, mime: 'image/png', buf: buf}, {id: id + '/m', mime: 'image/jpeg', buf: med, width: PAPER.w, height: PAPER.h}]};
        });
      });
    });
  }

  /* ------------------------------------------------------------------ document Word (.docx) */
  function xml(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\ud800-\udfff]/g, '')
      .replace(/[\ud800-\udbff](?![\udc00-\udfff])/g, '').replace(/(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function wRun(text, props) {
    var bits = String(text).split('\t').map(function (s) { return '<w:t xml:space="preserve">' + xml(s) + '</w:t>'; }).join('<w:tab/>');
    return '<w:r>' + (props ? '<w:rPr>' + props + '</w:rPr>' : '') + bits + '</w:r>';
  }
  function wPara(style, runs) { return '<w:p>' + (style ? '<w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' : '') + runs + '</w:p>'; }
  function colon() { return lang === 'fr' ? '\u00a0: ' : ': '; }
  function wMeta(label, value) { return wPara('Meta', wRun(label + colon(), '<w:b/>') + wRun(value)); }
  function wImage(n, cx, cy, alt, name) {
    return '<w:p><w:pPr><w:pStyle w:val="Picture"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + n + '" name="' + xml(name) + '" descr="' + xml(alt) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + n + '" name="image' + n + '.jpeg"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="rImg' + n + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }
  /* Un vrai tableau Word, sur toute la largeur du texte (9072 twips) ; la première ligne en gras si c'est un en-tête. */
  function wTable(rows, head) {
    var cols = rows[0].length, cw = Math.floor(9072 / cols), i, grid = '';
    function edge(k) { return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="8F8878"/>'; }
    for (i = 0; i < cols; i++) grid += '<w:gridCol w:w="' + cw + '"/>';
    return '<w:tbl><w:tblPr><w:tblW w:w="' + cw * cols + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(edge).join('') +
      '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' +
      rows.map(function (r, ri) {
        var bold = head && ri === 0;
        return '<w:tr>' + (bold ? '<w:trPr><w:tblHeader/></w:trPr>' : '') + r.map(function (c) {
          return '<w:tc><w:tcPr><w:tcW w:w="' + cw + '" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>' + (c ? wRun(c, bold ? '<w:b/>' : '') : '') + '</w:p></w:tc>';
        }).join('') + '</w:tr>';
      }).join('') + '</w:tbl>';
  }
  var W_LANG = {fr: 'fr-FR', en: 'en-US', ru: 'ru-RU'};
  var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function stylesXml() {
    function st(id, name, ppr, rpr, extra) {
      return '<w:style w:type="paragraph" w:styleId="' + id + '"' + (extra || '') + '><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>') +
        '<w:qFormat/><w:pPr>' + ppr + '</w:pPr><w:rPr>' + rpr + '</w:rPr></w:style>';
    }
    return X + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="' + W_LANG[lang] + '"/>' +
      '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      st('Normal', 'Normal', '', '', ' w:default="1"') +
      st('Title', 'Title', '<w:spacing w:after="200" w:line="240" w:lineRule="auto"/>', '<w:b/><w:sz w:val="40"/><w:szCs w:val="40"/>') +
      st('Meta', 'Meta', '<w:spacing w:after="40"/>', '<w:color w:val="5C5852"/><w:sz w:val="20"/><w:szCs w:val="20"/>') +
      st('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="26"/><w:szCs w:val="26"/>') +
      st('Picture', 'Picture', '<w:keepNext/><w:spacing w:before="200" w:after="60"/>', '') +
      st('Caption', 'caption', '<w:spacing w:after="200"/>', '<w:color w:val="5C5852"/><w:sz w:val="18"/><w:szCs w:val="18"/>') +
      st('Quote', 'Quote', '<w:spacing w:before="120" w:after="60"/><w:ind w:left="567" w:right="284"/>', '<w:i/><w:iCs/>') +
      st('QuoteBy', 'Quote By', '<w:spacing w:after="160"/><w:ind w:left="567" w:right="284"/>', '<w:color w:val="5C5852"/><w:sz w:val="20"/><w:szCs w:val="20"/>') +
      st('Place', 'Place', '<w:spacing w:before="80" w:after="160"/>', '<w:color w:val="5C5852"/><w:sz w:val="20"/><w:szCs w:val="20"/>') +
      st('Note', 'Note', '<w:spacing w:after="80"/>', '<w:sz w:val="20"/><w:szCs w:val="20"/>') +
      '</w:styles>';
  }
  /* photos : [{n, bytes, w, h, path}], files : [{path, name}] */
  function docx(e, photos, files) {
    var body = wPara('Title', wRun(titleOf(e)));
    body += wMeta(t('aDate'), fmtLong(e.created_at));
    if (e.place) body += wMeta(t('aPlace'), e.place);
    if (e.folder) body += wMeta(t('aFolder'), e.folder);
    body += wPara('Meta', '');
    var rels = '', maxW = 5760000, maxH = 7560000, view = blocksOf(e), byAtt = {}, placed = {}, seen = {};
    photos.forEach(function (p) { if (p.id) byAtt[p.id] = p; });
    function lines(s) { return String(s || '').replace(/\r\n?/g, '\n').split('\n'); }
    /* Chaque sorte d'image a son compte (« Photo 1 », « Dessin 1 », « Schéma 1 ») et sa description pour qui ne la voit pas. */
    var counts = {aPhoto: 0, aDraw: 0, aNet: 0};
    function picture(p) {
      var w = p.w || 1600, hh = p.h || 1200, k = Math.min(maxW / w, maxH / hh), cx = Math.round(w * k), cy = Math.round(hh * k);
      var kind = p.net ? 'aNet' : (p.draw ? 'aDraw' : 'aPhoto'), cap = t(kind) + ' ' + (++counts[kind]);
      var alt = p.net && p.data ? netAlt(p.data) : cap + (!p.draw && p.name ? colon() + p.name : '');
      body += wImage(p.n, cx, cy, alt, cap) + wPara('Caption', wRun(cap + colon() + p.path));
      rels += '<Relationship Id="rImg' + p.n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image' + p.n + '.jpeg"/>';
    }
    /* Une ligne de texte, qui commence à la position pos de son bloc ; les appels de note deviennent des chiffres en exposant. */
    function textRuns(line, pos, calls) {
      var out = '', from = 0;
      calls.forEach(function (x) {
        var at = x.at - pos;
        if (at < from || at + x.len > line.length) return;
        if (at > from) out += wRun(line.slice(from, at));
        out += wRun(String(x.n), '<w:vertAlign w:val="superscript"/>'); from = at + x.len;
      });
      if (from < line.length) out += wRun(line.slice(from));
      return out;
    }
    /* Dans l'ordre de la note : le texte, et à leur place les photos, les citations et les lieux. */
    view.blocks.forEach(function (b) {
      if (b.type === 'text') {
        var pos = 0, calls = view.bind.filter(function (x) { return x.b === b; });
        b.text.split('\n').forEach(function (line) { body += wPara('', textRuns(line.replace(/\r$/, ''), pos, calls)); pos += line.length + 1; });
      }
      else if (b.type === 'photo') { if (byAtt[b.att] && !placed[b.att]) { placed[b.att] = 1; picture(byAtt[b.att]); } }
      else if (b.type === 'quote') {
        if ((b.text || '').trim()) lines(b.text).forEach(function (line) { body += wPara('Quote', line ? wRun(line) : ''); });
        if ((b.who || '').trim()) body += wPara('QuoteBy', wRun(b.who.trim()));
      }
      else if (b.type === 'place') { if ((b.text || '').trim()) body += wPara('Place', wRun(t('aPlace') + colon(), '<w:b/>') + wRun(b.text.trim())); }
      else if (b.type === 'table') {
        /* Les lignes vides du bas (le tableau naît avec trois lignes) ne vont pas dans le document. */
        var rows = tableRows(b);
        while (rows.length > 1 && !rows[rows.length - 1].join('').trim()) rows.pop();
        if (rows.length > 1 || rows[0].join('').trim()) body += wTable(rows, !!b.head) + wPara('', '');
      }
    });
    var rest = photos.filter(function (p) { return !placed[p.id]; });
    if (rest.length) body += wPara('Heading2', wRun(t('aPhotos')));
    rest.forEach(picture);
    if (view.foot.length || view.loose.some(function (f) { return (f.text || '').trim(); })) {
      body += wPara('Heading2', wRun(t('foots')));
      view.foot.forEach(function (f, i) { body += wPara('Note', wRun((i + 1) + '. ' + (f.text || ''))); });
    }
    view.loose.forEach(function (f) { if ((f.text || '').trim()) body += wPara('Note', wRun('* ' + f.text)); });
    if (files.length) {
      body += wPara('Heading2', wRun(t('aFiles')));
      files.forEach(function (f) { body += wPara('', wRun(f.path + (f.name ? ' (' + t('aOrig') + colon() + f.name + ')' : ''))); });
    }
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    var doc = X + '<w:document ' + NS + '><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var stamp = new Date(e.created_at).toISOString().replace(/\.\d+Z$/, 'Z');
    /* Un document Word se rend en octets : il reste en mémoire, même avec beaucoup de photos. */
    var z = new Zip(true);
    z.add('[Content_Types].xml', utf8(X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'));
    z.add('_rels/.rels', utf8(X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'));
    z.add('word/document.xml', utf8(doc));
    z.add('word/_rels/document.xml.rels', utf8(X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + rels + '</Relationships>'));
    z.add('word/styles.xml', utf8(stylesXml()));
    z.add('docProps/core.xml', utf8(X + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
      'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xml(titleOf(e)) + '</dc:title><dc:creator>Corpus terrain</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + stamp + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + stamp + '</dcterms:modified></cp:coreProperties>'));
    photos.forEach(function (p) { z.add('word/media/image' + p.n + '.jpeg', p.bytes); });
    return z.bytes();
  }

  /* ------------------------------------------------------------------ archive */
  function pickForArchive(items, o) {
    return items.filter(function (e) {
      if (o.folder !== undefined && o.folder !== '*' && (e.folder || '') !== o.folder) return false;
      if (o.scope === 'new') return !e.archived_at;
      if (o.scope === 'period') { var d = localDay(e.created_at); return (!o.from || d >= o.from) && (!o.to || d <= o.to); }
      return true;
    });
  }
  function sizeOf(items) { var n = 0; items.forEach(function (e) { e.att.forEach(function (a) { n += (a.size || 0) + (a.kind === 'photo' ? Math.min(a.size || 0, 300000) : 0); }); n += 6000; }); return n; }
  function buildArchive(o, progress) {
    return allItems().then(function (items) {
      var chosen = pickForArchive(items, o).reverse();
      if (!chosen.length) return null;
      var z = new Zip(), names = new Names(), lines = [], chain = Promise.resolve(), done = 0, created = new Date();
      chosen.forEach(function (e) {
        chain = chain.then(function () {
          var dir = e.folder ? safeName(e.folder, 60) : ''; dir = dir ? dir + '/' : '';
          var base = localDay(e.created_at) + ' ' + (safeName(titleOf(e), 70) || t('untitled'));
          var docPath = names.take(dir, base, 'docx'), stem = docPath.slice(dir.length, -5);
          var photos = [], files = [], csvs = [], inner = Promise.resolve();
          /* Photos, dessins et schémas vont chacun dans leur dossier, numérotés à part. */
          var total = {aPhotos: 0, aDraws: 0, aNets: 0}, seen = {aPhotos: 0, aDraws: 0, aNets: 0};
          function shelf(a) { return a.draw ? 'aDraws' : (hasNet(a) ? 'aNets' : 'aPhotos'); }
          e.att.forEach(function (a) { if (a.kind === 'photo') total[shelf(a)]++; });
          e.att.forEach(function (a) {
            inner = inner.then(function () { return getFile(a.id); }).then(function (f) {
              if (!f) return null;
              var u8 = new Uint8Array(f.buf);
              if (a.kind !== 'photo') {
                var path = names.take(dir + (a.kind === 'audio' ? t('aAudio') : t('aDocs')) + '/', stem, extOf(a));
                z.add(path, u8); files.push({path: path.slice(dir.length), name: a.name});
                return null;
              }
              var n = photos.length + 1, sh = shelf(a), k = ++seen[sh];
              var p = names.take(dir + (e.type === 'document' && sh === 'aPhotos' ? t('aDocs') : t(sh)) + '/', stem + (total[sh] > 1 ? ' ' + k : ''), extOf(a));
              z.add(p, u8);
              return getFile(a.id + '/m').then(function (m) {
                if (hasNet(a) && netCsv(a.net)) { var cp = names.take(dir, stem + ' ' + t('aNet'), 'csv'); z.add(cp, utf8(netCsv(a.net))); csvs.push(cp); }
                photos.push({id: a.id, draw: !!a.draw, net: hasNet(a), data: hasNet(a) ? a.net : null, name: a.name, n: n, bytes: m ? new Uint8Array(m.buf) : u8, w: m ? m.width : a.width, h: m ? m.height : a.height, path: p.slice(dir.length)});
              });
            });
          });
          return inner.then(function () {
            z.add(docPath, docx(e, photos, files));
            lines.push(localDay(e.created_at) + ' ' + fmtTime(e.created_at) + '  ' + titleOf(e));
            if (e.place) lines.push('    ' + t('aPlace') + colon() + e.place);
            if (e.folder) lines.push('    ' + t('aFolder') + colon() + e.folder);
            lines.push('    ' + t('aWord') + colon() + docPath);
            photos.forEach(function (p) { lines.push('    ' + t(p.net ? 'aNet' : (p.draw ? 'aDraw' : 'aPhoto')) + colon() + dir + p.path); });
            csvs.forEach(function (c) { lines.push('    ' + t('aCsv') + colon() + c); });
            files.forEach(function (f) { lines.push('    ' + dir + f.path + (f.name ? '  (' + t('aOrig') + colon() + f.name + ')' : '')); });
            lines.push('');
            done++; if (progress) progress(done, chosen.length);
            /* Laisser respirer l'écran entre deux notes. */
            return new Promise(function (r) { setTimeout(r, 0); });
          });
        });
      });
      return chain.then(function () {
        var head = ['Corpus terrain', t('aIntro'), t('aIntro2'), '', t('aCreated') + colon() + fmtLong(created.toISOString()),
                    plural(chosen.length, t('nNotes')), '', ''];
        z.add(t('aSummary'), utf8('\ufeff' + head.concat(lines).join('\r\n').replace(/\u00a0/g, ' ')));
        var stamp = localInput(created.toISOString()).replace('T', '-').replace(':', '');
        return {blob: z.blob(), name: 'Corpus-terrain-' + stamp + '.zip', ids: chosen.map(function (e) { return e.id; }), count: chosen.length, at: created.toISOString()};
      });
    });
  }
  /* Une seule note : le même document Word que dans l'archive, et ses photos (sans métadonnées) comme fichiers à part.
     Rend {name, bytes, photos : [{name, data}]}. */
  var DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function buildNote(e) {
    var names = new Names(), base = localDay(e.created_at) + ' ' + (safeName(titleOf(e), 70) || t('untitled'));
    var docName = names.take('', base, 'docx'), photos = [], files = [], out = [], inner = Promise.resolve();
    var shots = e.att.filter(function (a) { return a.kind === 'photo'; });
    e.att.forEach(function (a) {
      inner = inner.then(function () { return getFile(a.id); }).then(function (f) {
        if (!f) return null;
        if (a.kind !== 'photo') { files.push({path: a.name || T[lang].types[a.kind === 'audio' ? 'audio' : 'document'], name: ''}); return null; }
        var n = photos.length + 1, u8 = new Uint8Array(f.buf), p = names.take('', base + (shots.length > 1 ? ' ' + n : ''), extOf(a));
        out.push({name: p, data: u8, type: a.mime === 'image/png' ? 'image/png' : 'image/jpeg'});
        return getFile(a.id + '/m').then(function (m) {
          if (hasNet(a) && netCsv(a.net)) out.push({name: names.take('', base + ' ' + t('aNet'), 'csv'), data: utf8(netCsv(a.net)), type: 'text/csv'});
          photos.push({id: a.id, draw: !!a.draw, net: hasNet(a), data: hasNet(a) ? a.net : null, name: a.name, n: n, bytes: m ? new Uint8Array(m.buf) : u8, w: m ? m.width : a.width, h: m ? m.height : a.height, path: p});
        });
      });
    });
    return inner.then(function () { return {name: docName, bytes: docx(e, photos, files), photos: out}; });
  }
  function saveAs(blob, name) {
    var url = URL.createObjectURL(blob), a = h('a', {href: url, download: name, hidden: true});
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function mark(ids, at, key) {
    return run(['items'], 'readwrite', function (tx) {
      var st = tx.objectStore('items');
      ids.forEach(function (id) { var r = st.get(id); r.onsuccess = function () { if (r.result) { var x = upgrade1(r.result, ''); x[key] = at; st.put(x); } }; });
    });
  }

  /* ------------------------------------------------------------------ paquet corpus-terrain v1 (pour la plateforme)
     Le format ne change pas : une note devient un élément « note » ; chacune de ses photos, un élément « photo »
     (ou « document ») ; chaque fichier audio, un élément « audio ». */
  function study() { return {code: getLS('ct-study-code', ''), title: getLS('ct-study-title', '')}; }
  function buildPackage(onlyNew) {
    return allItems().then(function (items) {
      var chosen = items.filter(function (e) { return !onlyNew || !e.exported_at; }).reverse();
      if (!chosen.length) return null;
      var z = new Zip(), listed = [], md = [], files = [], skipped = 0, chain = Promise.resolve();
      chosen.forEach(function (e) {
        var text = e.type === 'note' ? [e.title, e.text].filter(function (s) { return s && s.trim(); }).join('\n\n') : (e.text || '').trim();
        var caption = e.type === 'note' ? (e.title || '') : (e.title || '');
        if (text) {
          listed.push({id: e.note_id || e.id, type: 'note', created_at: e.created_at, link: e.link || '', place: e.place || '', kind: e.kind || 'observation', text: text});
          md.push('## ' + T[lang].types.note + ' · ' + e.created_at + (e.link ? ' · ' + e.link : ''), e.place ? t('aPlace') + colon() + e.place : '', text, '');
        }
        e.att.forEach(function (a) {
          if (a.kind === 'file') { skipped++; return; }
          /* Le paquet ne connaît que le JPEG : un dessin y entre par sa copie JPEG, avec sa propre empreinte. */
          if (a.draw || hasNet(a)) {
            chain = chain.then(function () { return getFile(a.id + '/m'); }).then(function (m) {
              if (!m) return null;
              return sha256(m.buf).then(function (digest) {
                var path = 'fichiers/' + a.id + '.jpg';
                listed.push({id: a.id, type: 'photo', created_at: e.created_at, link: e.link || '', place: e.place || '', caption: caption, people: 'no',
                  file: {path: path, name: String(a.name || 'dessin').replace(/\.png$/i, '') + '.jpg', mime: 'image/jpeg', size: m.buf.byteLength, sha256: digest, captured_at: a.captured_at || null, width: PAPER.w, height: PAPER.h}});
                files.push({path: path, buf: m.buf});
                md.push('## ' + T[lang].types.photo + ' · ' + e.created_at + (e.link ? ' · ' + e.link : ''), caption, path + ' · sha256 ' + digest, '');
              });
            });
            return;
          }
          chain = chain.then(function () { return getFile(a.id); }).then(function (f) {
            if (!f) return;
            var type = a.kind === 'audio' ? 'audio' : (e.type === 'document' ? 'document' : 'photo');
            var rec = {id: a.id, type: type, created_at: e.created_at, link: e.link || '', place: e.place || '', caption: caption};
            if (type === 'photo') rec.people = e.people || 'unknown';
            if (type === 'document') rec.doc_type = e.doc_type || 'other';
            var path = 'fichiers/' + a.id + '.' + (a.kind === 'photo' ? 'jpg' : extOf(a));
            rec.file = {path: path, name: a.name, mime: a.mime, size: a.size, sha256: a.sha256, captured_at: a.captured_at || null};
            if (a.width) { rec.file.width = a.width; rec.file.height = a.height; }
            files.push({path: path, buf: f.buf}); listed.push(rec);
            md.push('## ' + T[lang].types[type] + ' · ' + e.created_at + (e.link ? ' · ' + e.link : ''), caption, path + ' · sha256 ' + a.sha256, '');
          });
        });
      });
      return chain.then(function () {
        if (!listed.length) return null;
        var created = new Date().toISOString(), s = study();
        var doc = {format: 'corpus-terrain', version: 1, app: VERSION, created_at: created, lang: lang,
                   device: getLS('ct-device', ''), study: s, count: listed.length, items: listed};
        var readme = 'Corpus terrain : paquet de terrain\n\n' +
          'paquet.json\u00a0: notes et description de chaque élément (format «\u00a0corpus-terrain\u00a0», version 1).\n' +
          'fichiers/\u00a0: photos, documents et fichiers audio\u00a0; leur empreinte SHA-256 figure dans paquet.json.\n' +
          'sommaire.md\u00a0: le même contenu, lisible sans logiciel.\n\n' +
          'Les photos ne portent ni coordonnées GPS ni modèle d’appareil.\n';
        z.add('paquet.json', utf8(JSON.stringify(doc, null, 2)));
        z.add('sommaire.md', utf8('# Corpus terrain · ' + (s.code || s.title || '') + ' · ' + created + '\n\n' + md.filter(function (l) { return l !== undefined; }).join('\n') + '\n'));
        z.add('LISEZMOI.txt', utf8(readme));
        files.forEach(function (f) { z.add(f.path, new Uint8Array(f.buf)); });
        var stamp = created.slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
        var name = 'corpus-terrain-' + (s.code || 'paquet').replace(/[^A-Za-z0-9_-]+/g, '-') + '-' + stamp + '.zip';
        return {blob: z.blob(), name: name, ids: chosen.map(function (e) { return e.id; }), count: listed.length, at: created, skipped: skipped};
      });
    });
  }

  /* ------------------------------------------------------------------ écrans */
  var root = document.getElementById('app');
  var deferredInstall = null, leave = null, incoming = null, flushNow = null, sheetSave = null;
  /* Souris ou pavé tactile : on « clique », et le curseur peut entrer dans un champ sans ouvrir de clavier. */
  var FINE = !!(window.matchMedia && matchMedia('(pointer: fine)').matches);
  /* Mise à jour en attente. working : une archive ou un paquet se prépare, ou attend d'être partagé ; picking : l'appareil
     photo ou la galerie est ouvert (la page est alors cachée, et la recharger perdrait la photo). */
  var updateState = '', working = false, picking = false;
  function inField() { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  /* Recharge si rien n'est en cours. Page cachée : on recharge même si le curseur est resté dans un champ, le texte étant
     d'abord enregistré. Rend true si le rechargement est parti. */
  function applyUpdate() {
    if (updateState !== 'waiting' || working || picking || uploads > 0) return false;
    if (document.visibilityState !== 'hidden' && (inField() || sheet)) return false;
    updateState = 'reloading';
    var go = function () { location.reload(); };
    try { Promise.resolve(flushNow ? flushNow() : null).then(go, go); } catch (e) { go(); }
    return true;
  }
  var uploads = 0;
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }

  function shell(opts, content) {
    document.documentElement.lang = lang;
    root.textContent = '';
    root.className = 'app' + (opts.cls ? ' ' + opts.cls : '');
    var left = opts.back
      ? h('a', {class: 'iconbtn back', href: opts.back, onclick: opts.onback || null}, h('span', {'aria-hidden': 'true'}, '←\u00a0'), opts.backLabel || t('back'))
      : h('a', {class: 'logo', href: '#/', 'aria-label': 'Corpus terrain' + (QA ? ' QA' : '')}, 'Corpus', h('b', null, '.'), h('small', null, 'terrain'));
    if (QA) left = h('span', {class: 'lefty'}, left, h('span', {class: 'qa', text: 'QA'}));
    var right = opts.right || (opts.back ? null : h('a', {class: 'iconbtn', href: '#/reglages'}, t('settings')));
    root.appendChild(h('header', {class: 'top'}, left, right));
    /* Titre pour les lecteurs d'écran, là où l'écran n'en montre pas (carnet, note). */
    root.appendChild(h('main', null, opts.h1 ? h('h1', {class: 'vh', text: opts.h1}) : null, content));
    if (opts.tab) {
      root.className += ' has-tabs';
      root.appendChild(h('nav', {class: 'tabs', 'aria-label': 'Corpus terrain'}, [['home', '#/', 'note', t('tabHome')], ['archive', '#/archive', 'archive', t('tabArchive')], ['why', '#/pourquoi', 'why', t('tabWhy')]].map(function (x) {
        return h('a', {href: x[1], class: opts.tab === x[0] ? 'on' : null, 'aria-current': opts.tab === x[0] ? 'page' : null}, icon(x[2]), h('span', null, x[3]));
      })));
    }
    window.scrollTo(0, 0);
  }

  /* -------- installation : un bouton, puis ce que le téléphone permet
     Android, Chrome, Edge : la fenêtre du système. iPhone, iPad : Safari n'offre pas d'installation par bouton,
     on montre donc les deux gestes. Ailleurs (Instagram, LinkedIn, Chrome sur iPhone…) : ouvrir dans Safari. */
  function platform() {
    var ua = navigator.userAgent || '', ios = isIOS(), android = /Android/i.test(ua);
    var inapp = /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|Line\/|MicroMessenger|Twitter|TikTok|musical_ly|Snapchat|Pinterest|Telegram|WhatsApp|GSA\//i.test(ua);
    var kind = 'desktop';
    if (standalone()) kind = 'installed';
    else if (ios) kind = (inapp || /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|Brave/i.test(ua) || !/Version\/[\d.]+.*Safari\//.test(ua)) ? 'ios-other' : 'ios';
    else if (android) kind = ((inapp || /; wv\)/.test(ua)) && !deferredInstall) ? 'android-other' : 'android';
    var m = /Version\/(\d+)/.exec(ua);
    return {kind: kind, pad: ios && !/iPhone|iPod/.test(ua), version: m ? Number(m[1]) : 0};
  }
  function installLink() { return location.origin + location.pathname.replace(/index\.html$/, '') + '?installer=1'; }
  function copyLink(btn) {
    var url = installLink();
    function ok() { btn.textContent = ''; append(btn, [icon('check'), t('copied')]); toast(t('copied')); }
    function old() {
      var ta = h('textarea', {readonly: true, 'aria-hidden': 'true', class: 'linkbox'}); ta.value = url; btn.parentNode.appendChild(ta);
      var done = false; try { ta.focus(); ta.setSelectionRange(0, url.length); done = document.execCommand('copy'); } catch (e) { done = false; }
      ta.remove(); if (done) ok(); else toast(t('copyFail'));
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, old); else old();
  }
  var sheet = null, sheetFrom = null, sheetBye = null;
  /* La feuille occupe un pas d'historique : le bouton ou le geste « retour » la ferme au lieu de quitter le carnet.
     fromBack : c'est justement ce retour qui ferme, le pas est déjà défait. */
  function sheetStep() { try { return !!(history.state && history.state.sheet); } catch (e) { return false; } }
  function closeSheet(fromBack) {
    if (!sheet) return;
    if (fromBack !== true && sheetStep()) { try { history.back(); } catch (e) { /* sans importance */ } }
    sheet.remove(); sheet = null; lockPage(false); behindSheet(false);
    if (sheetFrom && document.contains(sheetFrom)) { try { sheetFrom.focus({preventScroll: true}); } catch (e) { /* sans importance */ } }
    sheetFrom = null;
    /* Ce que la feuille doit faire en se fermant, quelle que soit la façon de la fermer (le dessin s'enregistre). */
    var bye = sheetBye; sheetBye = null; if (bye) bye();
    setTimeout(applyUpdate, 0);
  }
  /* Tant qu'une feuille est ouverte, la page dessous ne défile pas et ne glisse pas : sur iPhone, « overflow: hidden » ne suffit
     pas (le clavier fait défiler la page sous la feuille). Le corps est figé à sa place, puis remis où il était. */
  var lockY = null;
  function lockPage(on) {
    var root = document.documentElement, b = document.body;
    if (on) {
      if (lockY !== null) return;
      lockY = Math.max(0, Math.round(window.pageYOffset || root.scrollTop || 0));
      b.style.setProperty('--lock-y', lockY + 'px'); root.classList.add('sheet-open');
    } else {
      if (lockY === null) return;
      var y = lockY; lockY = null;
      root.classList.remove('sheet-open'); b.style.removeProperty('--lock-y');
      window.scrollTo(0, y);
    }
  }
  /* Derrière la feuille, la page ne reçoit ni le toucher, ni le clavier, ni le lecteur d'écran. */
  function behindSheet(on) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === sheet || el.tagName === 'SCRIPT') return;
      if (on) { if (!el.inert) { el.inert = true; el.setAttribute('data-behind', ''); } }
      else if (el.hasAttribute('data-behind')) { el.inert = false; el.removeAttribute('data-behind'); }
    });
  }
  /* Tab tourne dans la feuille : du dernier bouton au premier, et retour. */
  function sheetTab(ev) {
    if (ev.key !== 'Tab' || !sheet) return;
    var box = sheet.querySelector('.sheet');
    var stops = Array.prototype.filter.call(box.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]'), function (el) {
      return !el.disabled && !el.hidden && el.getClientRects().length;
    });
    var at = stops.indexOf(document.activeElement);
    if (!stops.length) { ev.preventDefault(); box.focus(); return; }
    if (ev.shiftKey && at <= 0) { ev.preventDefault(); stops[stops.length - 1].focus(); }
    else if (!ev.shiftKey && (at === -1 || at === stops.length - 1)) { ev.preventDefault(); stops[0].focus(); }
  }
  function openSheet(title, parts, outside) {
    var from = sheet ? sheetFrom : document.activeElement;
    if (sheet) { sheet.remove(); sheet = null; var bye = sheetBye; sheetBye = null; if (bye) bye(); }
    sheetFrom = from;
    var x = h('button', {type: 'button', class: 'sheet-x', 'aria-label': t('close'), onclick: closeSheet}, icon('close'));
    var box = h('section', {class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title', tabindex: '-1'},
      h('div', {class: 'sheet-head'}, h('h2', {id: 'sheet-title', text: title}), x), parts);
    sheet = h('div', {class: 'sheet-back', onclick: function (ev) { if (ev.target === sheet) closeSheet(); }}, box, outside);
    document.body.appendChild(sheet); behindSheet(true);
    if (!sheetStep()) { try { history.pushState({sheet: 1}, ''); } catch (e) { /* sans importance */ } }
    /* Après le pas d'historique : le navigateur y note le défilement de la page, il doit noter le vrai, pas celui de la page figée. */
    lockPage(true); keyboard();
    try { box.focus({preventScroll: true}); } catch (e) { /* sans importance */ }
  }
  function istep(n, ic, title, sub) {
    return h('li', {class: 'istep'}, h('span', {class: 'ic'}, ic, h('span', {class: 'n', 'aria-hidden': 'true', text: String(n)})),
      h('span', {class: 'tx'}, h('b', {text: title}), sub ? h('span', {text: sub}) : null));
  }
  function appIcon() { return h('img', {src: 'icon-192.png', alt: '', width: '40', height: '40'}); }
  function promptInstall() {
    var p = deferredInstall; if (!p) return;
    deferredInstall = null;
    try {
      p.prompt();
      p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') closeSheet(); else if (sheet) installSheet(); refreshHome(); }).catch(function () {});
    } catch (e) { installSheet(); }
  }
  /* Le bouton « Installer » : fenêtre du système si elle est disponible, sinon la feuille d'explication. */
  function askInstall() {
    var pf = platform();
    if (pf.kind === 'installed') return;
    if (deferredInstall && pf.kind === 'android') promptInstall(); else installSheet();
  }
  function installSheet() {
    var pf = platform();
    if (pf.kind === 'installed') { closeSheet(); return; }
    var copyBtn = h('button', {type: 'button', class: 'btn wide', onclick: function () { copyLink(copyBtn); }}, icon('copy'), t('copy'));
    var link = h('p', {class: 'linkbox', text: installLink().replace(/^https?:\/\//, '')});
    if (pf.kind === 'ios-other' || pf.kind === 'android-other') {
      var ios = pf.kind === 'ios-other';
      openSheet(t(ios ? 'safariT' : 'chromeT'), [h('p', {class: 'lead', text: t(ios ? 'safariLead' : 'chromeLead')}), link, copyBtn,
        ios ? h('p', {class: 'callout', text: t('iosNote')}) : null]);
      return;
    }
    if (pf.kind === 'ios') {
      allItems().catch(function () { return []; }).then(function (items) {
        var modern = pf.version >= 26 && !pf.pad;
        var first = modern ? istep(1, icon('dots'), t('iosDots'), t('iosDotsSub')) : istep(1, icon('share'), t('iosShare'), t(pf.pad ? 'iosShareSubPad' : 'iosShareSub'));
        var has = items.length ? h('div', {class: 'callout warn', role: 'note'}, h('span', {text: t('iosHas')}),
          h('a', {class: 'btn sec', href: '#/archive', text: t('backupGo'), onclick: function (ev) {
            /* Le pas d'historique de la feuille devient celui de l'archive : « retour » ramène au carnet. */
            ev.preventDefault(); var step = sheetStep(); closeSheet(true);
            if (step) { try { history.replaceState(null, '', '#/archive'); route(); return; } catch (e) { /* on passe par l'adresse */ } }
            location.hash = '#/archive';
          }})) : h('p', {class: 'callout', text: t('iosNote')});
        /* La flèche montre où est le bouton dans Safari : en bas sur iPhone, en haut à droite sur iPad. */
        var pointer = h('p', {class: 'pointer' + (pf.pad ? ' up' : (modern ? ' right' : '')), 'aria-hidden': 'true'}, h('span', {text: t(pf.pad ? 'here' : 'hereBar')}), icon('down'));
        openSheet(t('insT'), [
          h('p', {class: 'lead', text: t('insLead')}),
          h('ol', {class: 'isteps'}, first, istep(2, icon('addhome'), t('iosAdd'), t('iosAddSub')), istep(3, appIcon(), t('iosOpen'), t('iosOpenSub'))),
          h('p', {class: 'alt', text: t(modern ? 'iosAltNew' : 'iosAltOld') + ' ' + t('iosNoMenu')}),
          has,
          pf.pad ? null : pointer], pf.pad ? pointer : null);
      });
      return;
    }
    if (pf.kind === 'android') {
      openSheet(t('insT'), deferredInstall ? [
        h('p', {class: 'lead', text: t('andLead')}),
        h('button', {type: 'button', class: 'btn wide install-now', onclick: promptInstall}, icon('install'), t('installApp'))
      ] : [
        h('p', {class: 'lead', text: t('insLead')}),
        h('ol', {class: 'isteps'}, istep(1, icon('vdots'), t('andMenu'), t('andMenuSub')), istep(2, icon('install'), t('andAdd'), t('andAddSub')), istep(3, appIcon(), t('iosOpen'), t('iosOpenSub')))]);
      return;
    }
    openSheet(t('installPhone'), [
      h('p', {class: 'lead', text: t('pcLead')}),
      h('div', {class: 'qr'}, h('img', {src: '../img/terrain/qr.svg', alt: 'QR : ' + installLink().replace(/^https?:\/\//, ''), width: '156', height: '156'})),
      h('p', {class: 'alt', text: t('pcOr')}), link, copyBtn,
      deferredInstall ? h('button', {type: 'button', class: 'btn sec wide install-now', onclick: promptInstall}, icon('install'), t('pcBtn')) : null]);
  }
  function refreshHome() { if (!leave && (location.hash || '#/') === '#/') route(); }
  function installBar() {
    var pf = platform();
    if (pf.kind === 'installed' || getLS('ct-installed', '') || getLS('ct-install-later', '')) return null;
    var bar = h('div', {class: 'installbar'},
      h('button', {type: 'button', class: 'go', onclick: askInstall}, icon('install'),
        h('span', null, h('span', {class: 't', text: t(pf.kind === 'desktop' ? 'installPhone' : 'installApp')}), h('span', {class: 'd', text: t('installSub')}))),
      h('button', {type: 'button', class: 'x', 'aria-label': t('later'), title: t('later'), onclick: function () { setLS('ct-install-later', '1'); bar.remove(); }}, icon('close')));
    return bar;
  }
  function seg(name, options, value, label) {
    return h('div', {class: 'seg', role: 'radiogroup', 'aria-label': label}, options.map(function (o) {
      return h('label', null, h('input', {type: 'radio', name: name, value: o[0], checked: o[0] === value}), h('span', null, o[1]));
    }));
  }
  function field(label, input, hint) { return h('label', {class: 'f'}, h('span', {class: 'fl', text: label}), input, hint ? h('span', {class: 'hint', text: hint}) : null); }
  function val(form, name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
  function fileInput(attrs, onfiles) {
    var input = h('input', Object.assign({type: 'file'}, attrs));
    input.addEventListener('change', function () { var files = Array.prototype.slice.call(input.files || []); input.value = ''; if (files.length) onfiles(files); });
    return input;
  }
  var ACCEPT_AUDIO = 'audio/*,.m4a,.mp3,.wav,.aac,.ogg,.amr,.3gp';

  /* -------- accueil */
  /* Seconde ligne d'un résultat : là où le mot a été trouvé (heure et lieu, sinon le passage du texte, l'enquête ou le code). */
  function found(e, meta, q) {
    var hit = marked(meta, q); if (hit) return hit;
    if (marked(titleOf(e), q)) return null;
    return passage(e.text, q) || marked(e.folder, q) || marked(e.link, q);
  }
  function row(e, dated, q) {
    var first = e.att.filter(function (a) { return a.thumb; })[0];
    var lead = first ? h('img', {class: 'thumb', src: first.thumb, alt: ''}) : h('span', {class: 'tag'}, icon(e.type === 'note' ? 'note' : e.type));
    var draws = e.att.filter(function (a) { return a.draw; }).length, nets = e.att.filter(function (a) { return !a.draw && hasNet(a); }).length;
    var photos = e.att.filter(function (a) { return a.kind === 'photo'; }).length - draws - nets, others = e.att.length - photos - draws - nets;
    var bits = [fmtTime(e.created_at)];
    /* Une note épinglée sort de son jour : sa ligne porte donc la date. */
    if (dated) { try { bits.unshift(new Date(e.created_at).toLocaleDateString(lang, {day: 'numeric', month: 'short'})); } catch (err) { bits.unshift(localDay(e.created_at)); } }
    if (e.place) bits.push(e.place);
    if (photos) bits.push(plural(photos, t('nPhotos')));
    if (draws) bits.push(plural(draws, t('nDraw')));
    if (nets) bits.push(plural(nets, t('nNet')));
    if (others) bits.push(plural(others, t('nFiles')));
    return h('li', null, h('a', {class: 'row', href: '#/e/' + e.id}, lead,
      h('span', {class: 'body'}, h('span', {class: 'l1'}, (q && marked(titleOf(e), q)) || titleOf(e)), h('span', {class: 'l2'}, (q && found(e, bits.join(' · '), q)) || bits.join(' · '))),
      e.archived_at ? null : h('span', {class: 'dot', role: 'img', 'aria-label': t('notArchived'), title: t('notArchived')})));
  }
  function home() {
    allItems().then(function (items) {
      var folders = [], seen = {};
      items.forEach(function (e) { if (e.folder && !seen[e.folder]) { seen[e.folder] = 1; folders.push(e.folder); } });
      var current = getLS('ct-view', '*'); if (current !== '*' && !seen[current]) current = '*';
      var listBox = h('div', {class: 'days'});
      var searchInput = h('input', {type: 'search', name: 'q', placeholder: t('search'), 'aria-label': t('search'), autocomplete: 'off', enterkeyhint: 'search'});
      function paint() {
        var q = fold(searchInput.value.trim());
        var shown = items.filter(function (e) {
          if (current !== '*' && e.folder !== current) return false;
          return !q || fold([e.title, e.text, e.place, e.folder, e.link].join(' ')).indexOf(q) >= 0;
        });
        listBox.textContent = '';
        if (!shown.length) {
          if (items.length) { listBox.appendChild(h('p', {class: 'empty', text: t('noResult')})); return; }
          /* Premier lancement : une phrase et un exemple de note, qui n'est pas enregistré. */
          listBox.appendChild(h('div', {class: 'first'}, h('p', {class: 'empty', text: t(FINE ? 'emptyM' : 'empty')}),
            h('div', {class: 'example', 'aria-label': t('exTag')}, h('span', {class: 'extag', text: t('exTag')}), h('span', {class: 'ext', text: t('exTitle')}),
              h('span', {class: 'exm', text: t('exMeta')}), h('span', {class: 'exb', text: t('exText')}),
              h('span', {class: 'exph', 'aria-hidden': 'true'}, h('span', null, icon('photo')), h('span', null, icon('photo'))))));
          return;
        }
        var day = null, ul = null;
        if (q) listBox.appendChild(h('p', {class: 'found', role: 'status', text: plural(shown.length, t('nNotes'))}));
        /* Les notes épinglées d'abord, dans leur groupe ; les autres par jour. L'archive, elle, garde l'ordre des dates. */
        var pins = shown.filter(function (e) { return e.pinned; });
        if (pins.length) listBox.appendChild(h('section', {class: 'day pinned'}, h('h2', {text: t('pinned')}), h('ul', {class: 'list'}, pins.map(function (e) { return row(e, true, q); }))));
        shown.forEach(function (e) {
          if (e.pinned) return;
          var d = localDay(e.created_at);
          if (d !== day) { day = d; ul = h('ul', {class: 'list'}); listBox.appendChild(h('section', {class: 'day'}, h('h2', {text: dayLabel(d)}), ul)); }
          ul.appendChild(row(e, false, q));
        });
      }
      searchInput.addEventListener('input', paint);
      function tile(type, label, attrs) {
        return h('label', {class: 'tile'}, icon(type), h('span', {text: label}),
          fileInput(Object.assign({'aria-label': label}, attrs), function (files) { incoming = files; location.hash = '#/new/' + type; }));
      }
      var chips = folders.length ? h('div', {class: 'chips', role: 'group', 'aria-label': t('folder')}, [['*', t('allFolders')]].concat(folders.map(function (f) { return [f, f]; })).map(function (c) {
        return h('button', {type: 'button', class: 'chip' + (c[0] === current ? ' on' : ''), 'aria-pressed': c[0] === current ? 'true' : 'false', onclick: function () {
          current = c[0]; setLS('ct-view', current);
          Array.prototype.forEach.call(chips.children, function (b) { var on = b === this; b.className = 'chip' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }, this);
          paint();
        }}, c[1]);
      })) : null;
      var pending = items.filter(function (e) { return !e.archived_at; }).length;
      var content = [
        h('section', {class: 'hero'},
          installBar(),
          h('a', {class: 'newnote', href: '#/new/note'}, icon('plus'), h('span', null, h('span', {class: 't', text: t('newNote')}), h('span', {class: 'd', text: t('newNoteD')}))),
          h('div', {class: 'tiles'},
            tile('photo', t('photo'), {accept: 'image/*', multiple: true}),
            tile('audio', t('audio'), {accept: ACCEPT_AUDIO}),
            tile('document', t('doc'), {accept: 'image/*,application/pdf', multiple: true})),
          /* La seconde phrase ne se coupe pas : pas de mot seul sur sa ligne. */
          h('p', {class: 'keep'}, icon('lock'), h('span', null, h('strong', {text: t('keep')}), ' ', h('span', {class: 'nw', text: t('keepSub')})))),
        reminder(items),
        items.length ? h('div', {class: 'searchbox'}, icon('search'), searchInput) : null,
        chips,
        listBox,
        items.length && pending ? h('div', {class: 'backup'},
          h('p', {class: 'legend'}, h('span', {class: 'dot'}), ' ' + pending + ' ' + t('notArchived')),
          h('p', {class: 'note', text: t('backupHint')}),
          h('a', {class: 'link', href: '#/archive', text: t('backupGo') + ' ›'})) : null,
        QA ? h('p', {class: 'qa-note', text: t('qaNote')}) : null,
        /* Chaque morceau tient sur une ligne avec son séparateur : aucune ligne ne commence par un point médian. */
        h('p', {class: 'foot'}, h('span', null, t('free') + ' ·'), ' ', h('span', null, t('offline') + ' ·'), ' ',
          h('span', null, h('a', {href: GUIDE[lang] || GUIDE.fr, text: t('guide')}), ' ·'), ' ', h('span', null, t('about') + ' ' + VERSION))
      ];
      shell({tab: 'home', cls: 'is-home', h1: t('tabHome')}, content);
      paint();
    }).catch(fail);
  }
  /* « N notes hors archive depuis le … » : dès qu'une note attend depuis plus de sept jours, ou que dix notes attendent.
     La date est celle de la plus ancienne écriture qui n'est dans aucune archive. La croix masque la ligne une semaine. */
  var WEEK = 7 * 86400000;
  function reminder(items) {
    var open = items.filter(function (e) { return !e.archived_at; }), now = Date.now(), oldest = now;
    if (!open.length) return null;
    var later = Number(getLS('ct-remind-later', '0')) || 0;
    if (later && later <= now && now - later < WEEK) return null;
    open.forEach(function (e) { var at = Date.parse(e.updated_at || e.created_at); if (!isNaN(at) && at < oldest) oldest = at; });
    if (open.length < 10 && now - oldest < WEEK) return null;
    var box = h('div', {class: 'remind', role: 'note'},
      h('div', {class: 'body'}, h('p', {text: plural(open.length, t('remind')).replace('{d}', fmtDay(oldest))}),
        h('a', {class: 'link', href: '#/archive', text: t('remindGo') + ' ›'})),
      h('button', {type: 'button', class: 'x', 'aria-label': t('remindLater'), title: t('remindLater'), onclick: function () { setLS('ct-remind-later', String(Date.now())); box.remove(); }}, icon('close')));
    return box;
  }
  function installCard() {
    return h('section', {class: 'card'}, h('h2', null, t('install')),
      h('button', {class: 'btn', type: 'button', onclick: askInstall}, icon('install'), t(platform().kind === 'desktop' ? 'installPhone' : 'installApp')),
      isIOS() ? h('p', {class: 'note', text: t('iosNote')}) : null);
  }

  /* -------- une note : tout s'enregistre à mesure */
  function blank(type) {
    return {v: 2, id: uuid(), type: T.fr.types[type] ? type : 'note', created_at: new Date().toISOString(), updated_at: null, title: '', text: '', place: '',
            folder: getLS('ct-folder', ''), att: [], kind: 'observation', link: '', people: 'unknown', doc_type: 'other', exported_at: null, archived_at: null};
  }
  function isEmpty(e) { return !(e.title || '').trim() && !(e.text || '').trim() && !e.att.length; }
  function looksImage(f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name || ''); }
  function ingest(f, preset) {
    if (f.size > MAX_FILE) return Promise.reject(new Error('tooBig'));
    var id = preset || uuid(), taken = f.lastModified ? new Date(f.lastModified).toISOString() : null;
    var isImage = looksImage(f);
    if (isImage) {
      return processImage(f).then(function (p) {
        return sha256(p.buf).then(function (digest) {
          var list = [{id: id, mime: 'image/jpeg', buf: p.buf}];
          if (p.med) list.push({id: id + '/m', mime: 'image/jpeg', buf: p.med, width: p.mw, height: p.mh});
          return {files: list, att: {id: id, kind: 'photo', name: (f.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', size: p.buf.byteLength, sha256: digest,
                  captured_at: taken, width: p.width, height: p.height, thumb: p.thumb}};
        });
      }, function (e) { var err = new Error('badImage'); err.cause = e; throw err; });
    }
    return readAs(f).then(function (buf) {
      return sha256(buf).then(function (digest) {
        var mime = f.type || 'application/octet-stream';
        var isAudio = /^audio\//.test(mime) || /\.(m4a|mp3|wav|aac|ogg|oga|amr|3gp|flac|caf|aiff?|weba)$/i.test(f.name || '');
        return {files: [{id: id, mime: mime, buf: buf}],
                att: {id: id, kind: isAudio ? 'audio' : 'file', name: f.name || '', mime: mime, size: buf.byteLength, sha256: digest, captured_at: taken, width: 0, height: 0, thumb: ''}};
      });
    });
  }
  function editor(id, type) {
    (id ? getItem(id) : Promise.resolve(null)).then(function (found) {
      if (id && !found) { location.replace('#/'); return; }
      var e = found || blank(type), persisted = !!found, changed = false, gone = false, busy = 0;
      /* base : la note telle que cette fenêtre l'a lue ou écrite en dernier (voir merge3). writing : écritures en cours. */
      var base = found ? clone(found) : null, failed = false, told = false, writing = 0, alive = true;
      var chain = Promise.resolve(), queue = Promise.resolve(), timer = null;
      var status = h('span', {class: 'savestate' + (persisted ? ' is-ok' : ''), role: 'status', text: persisted ? t('saved') : ''});
      /* Une écriture avait échoué et la note a été quittée : ce qui était tapé revient à l'écran et repart vers la base. */
      var kept = found ? draftOf(UNSAVED + e.id) : null, drafted = false;   /* drafted : la copie de secours vient de cette fenêtre */
      if (kept && kept.mine.updated_at >= (found.updated_at || '')) {
        /* Un champ absent de la copie mais présent dans sa base a été retiré (note désépinglée). */
        FIELDS.concat(BODY).forEach(function (f) { if (kept.mine[f] !== undefined) e[f] = kept.mine[f]; else if (kept.base && kept.base[f] !== undefined) delete e[f]; });
        e.updated_at = kept.mine.updated_at; changed = true; drafted = true;
        status.textContent = t('saving'); status.classList.remove('is-ok'); timer = setTimeout(flush, 400);
      }
      function touch() {
        changed = true; e.updated_at = new Date().toISOString(); e.archived_at = null; e.exported_at = null;
        status.textContent = t('saving'); status.classList.remove('is-ok'); clearTimeout(timer); timer = setTimeout(flush, 400);
      }
      function attKey(list) { return (list || []).map(function (a) { return a.id + ':' + a.sha256; }).join(','); }
      /* Ce qu'une autre fenêtre a changé entre-temps entre dans celle-ci, sauf là où l'on vient d'écrire ici. */
      function absorb(out, snap) {
        var fields = false, body = false, files = false;
        FIELDS.forEach(function (f) {
          if (same(out[f], snap[f]) || !same(e[f], snap[f])) return;
          if (out[f] === undefined) delete e[f]; else e[f] = out[f];
          fields = true;
        });
        if (attKey(out.att) !== attKey(snap.att) && attKey(e.att) === attKey(snap.att)) { e.att = out.att.slice(); files = true; }
        if (!same(bodyOf(out), bodyOf(snap)) && same(bodyOf(e), bodyOf(snap))) {
          BODY.forEach(function (f) { if (out[f] === undefined) delete e[f]; else e[f] = clone(out[f]); });
          body = true;
        }
        if (!changed) { e.updated_at = out.updated_at; e.archived_at = out.archived_at; e.exported_at = out.exported_at; }
        if (!alive) return;
        if (fields) showFields();
        if (body) { load(); paintBlocks(); paintFoot(); }
        if (body || files) paintAtt();
      }
      function wrote(out, snap, at) {
        persisted = true; failed = false; told = false; base = out; absorb(out, snap); askPersist();
        if (alive && !gone && !sheet && (location.hash || '').indexOf('#/new/') === 0) history.replaceState(stateNow(), '', '#/e/' + e.id);
        if (!changed && !writing) { if (drafted) { delLS(UNSAVED + e.id); drafted = false; } status.textContent = t('saved') + ' · ' + fmtTime(at); status.classList.add('is-ok'); }
        if (wire) { try { wire.postMessage({id: e.id}); } catch (err) { /* canal fermé */ } }
      }
      /* La note a été supprimée dans une autre fenêtre : on le dit et on revient au carnet. */
      function vanished() {
        var open = alive && !gone; gone = true; clearTimeout(timer); delLS(UNSAVED + e.id); dropPics(e.id);
        if (open) { toast(t('deleted')); toList(); }
      }
      function heard(ev) {
        if (!alive || gone || changed || writing || !base || !ev.data || ev.data.id !== e.id) return;
        getItem(e.id).then(function (cur) {
          if (!cur || !alive || gone || changed || writing || !base || same(cur.rev, base.rev)) return;
          /* Le curseur de cette fenêtre reste où il était, même si la note est redessinée. */
          var sel = 'form.entry textarea, form.entry input', act = document.activeElement, at = act ? Array.prototype.indexOf.call(document.querySelectorAll(sel), act) : -1, a = 0, z = 0;
          if (at >= 0) { try { a = act.selectionStart; z = act.selectionEnd; } catch (err) { a = z = null; } }
          absorb(cur, base); base = clone(cur);
          var now = at >= 0 ? document.querySelectorAll(sel)[at] : null;
          if (now && now !== document.activeElement && now.tagName === act.tagName && !now.disabled) {
            try { now.focus({preventScroll: true}); if (a !== null && typeof a === 'number') now.setSelectionRange(Math.min(a, now.value.length), Math.min(z, now.value.length)); } catch (err) { /* champ sans sélection */ }
          }
        }).catch(function () {});
      }
      if (wire) wire.addEventListener('message', heard);
      /* L'écriture a échoué (plus de place) : on le dit une fois, on garde une copie de secours et on réessaie tout seul. */
      function broke(err) {
        if (err && err.deleted) { vanished(); return; }
        failed = true; changed = true; status.textContent = t('error'); status.classList.remove('is-ok');
        if (!told) { told = true; fail(err); }
        writeDraft();
        clearTimeout(timer); if (!gone && alive) timer = setTimeout(flush, 2500);
      }
      function writeDraft() {
        if (gone || (!changed && !writing) || (isEmpty(e) && !persisted)) return;
        var mine = {}, b = null, k;
        for (k in e) if (k !== 'att') mine[k] = e[k];
        mine.att = [];
        if (base) { b = {att: []}; FIELDS.concat(BODY).forEach(function (f) { if (base[f] !== undefined) b[f] = base[f]; }); }
        setLS(UNSAVED + e.id, JSON.stringify({mine: mine, base: b})); drafted = true;
      }
      function flush() {
        clearTimeout(timer);
        if (gone || !changed) return chain;
        if (isEmpty(e) && !persisted) return chain;
        changed = false; writing++;
        /* La copie se prend au moment d'écrire, après un éventuel ajout de fichier en cours : aucune pièce jointe ne s'efface. */
        var snap = null;
        chain = chain.then(function () { snap = clone(e); return saveItem(snap, base, []); }).then(function (out) {
          writing--; setLS('ct-folder', snap.folder || ''); wrote(out, snap, new Date().toISOString());
        }, function (err) { writing--; broke(err); });
        return chain;
      }
      /* Un fichier n'apparaît dans la note qu'une fois écrit avec elle, d'un seul geste. S'il n'y a plus de place, il n'apparaît pas. */
      function attach(a, files, drop) {
        clearTimeout(timer);
        function put(list) { var at = -1; list.forEach(function (x, i) { if (x.id === a.id) at = i; }); if (at >= 0) list[at] = a; else list.push(a); }
        status.textContent = t('saving');
        var snap = null, now = null, was = false;
        var p = chain.then(function () {
          was = changed; changed = false; writing++;
          snap = clone(e); now = new Date().toISOString();
          put(snap.att); snap.updated_at = now; snap.archived_at = null; snap.exported_at = null;
          return saveItem(snap, base, files, drop);
        });
        chain = p.then(function (out) {
          writing--; put(e.att); e.updated_at = now; e.archived_at = null; e.exported_at = null;
          wrote(out, snap, now);
        }, function (err) {
          writing--; if (err && err.deleted) { vanished(); return; }
          status.textContent = t('error');
          if (was || changed) { changed = true; clearTimeout(timer); timer = setTimeout(flush, 400); }
        });
        return p.then(function () { return chain; });
      }
      /* hard : la page s'en va (rechargement, fermeture, arrière-plan) ; la copie de secours part tout de suite, sans attendre la base. */
      flushNow = function (hard) { if (hard) { flush(); writeDraft(); } return queue.then(flush); };
      leave = function () {
        flushNow = null;
        return queue.then(flush).then(function () {
          alive = false; clearTimeout(timer); if (wire) wire.removeEventListener('message', heard);
          if (!gone && isEmpty(e)) { delLS(UNSAVED + e.id); return delEntry(e); }
          /* L'écriture échoue encore : la copie de secours reste, plus de nouvel essai en arrière-plan ; un dernier essai tout de suite. */
          if (failed && !gone) { writeDraft(); return adoptUnsaved(); }
        });
      };

      var titleIn = h('input', {type: 'text', name: 'title', class: 'title-in', value: e.title, placeholder: t('titlePh'), 'aria-label': t('title'), autocomplete: 'off', enterkeyhint: 'next', maxlength: '160'});
      /* La note : une suite de blocs. À l'écran il y a toujours du texte au début, à la fin et entre deux blocs qui ne sont
         pas du texte, pour pouvoir écrire partout ; ces textes vides ne s'enregistrent pas (voir sync). */
      /* Dans un bloc de texte, fm : les appels de note [{at, len, f : la note}] ; ils suivent le texte à chaque frappe (retrack).
         loose : les notes dont l'appel a disparu du texte ; elles restent dans la liste, sans numéro, jusqu'à ce qu'on les supprime. */
      var view = null, blocks = [], foot = [], loose = [], els = {}, mem = null, owed = false;
      var box = h('div', {class: 'blocks', tabindex: '-1'}), footBox = h('div', {class: 'foots', hidden: true});
      function tb(text) { return {id: bid(), type: 'text', text: text || '', fm: []}; }
      function load() {
        view = blocksOf(e); foot = view.foot; loose = view.loose;
        view.blocks.forEach(function (b) { if (b.type === 'text') { b.fm = []; delete b.marks; } });
        view.bind.forEach(function (x) { x.b.fm.push({at: x.at, len: x.len, f: foot[x.n - 1]}); });
        blocks = norm(view.blocks); tidy();
      }
      function find(id) { return blocks.filter(function (b) { return b.id === id; })[0] || null; }
      function norm(list) {
        var out = [];
        list.forEach(function (b) {
          var last = out[out.length - 1];
          if (b.type === 'text') {
            if (last && last.type === 'text') { if (b.text === '') return; if (last.text === '') { out[out.length - 1] = b; return; } }
          } else if (!last || last.type !== 'text') out.push(tb(''));
          out.push(b);
        });
        if (!out.length || out[out.length - 1].type !== 'text') out.push(tb(''));
        return out;
      }
      /* Ce qui compte : tout sauf les textes vides. Deux textes qui se suivent n'en font qu'un. */
      function units() { return blocks.filter(function (b) { return b.type !== 'text' || b.text !== ''; }); }
      function joined(list) {
        var out = [];
        list.forEach(function (b) {
          var last = out[out.length - 1];
          if (b.type === 'text' && last && last.type === 'text') {
            var off = last.text.length + 1;
            (b.fm || []).forEach(function (m) { last.fm.push({at: m.at + off, len: m.len, f: m.f}); });
            last.text += '\n' + b.text;
          } else out.push(b);
        });
        return out;
      }
      /* Le bloc tel qu'il s'enregistre : sans « fm », avec « marks » (les positions des appels de note). */
      function bare(b) {
        var fm = b.fm, c; delete b.fm; c = clone(b); if (fm) b.fm = fm;
        delete c.marks; if (fm && fm.length) c.marks = fm.map(function (m) { return m.at; });
        return c;
      }
      function unmarked(b) { var s = b.text, out = '', from = 0; (b.fm || []).forEach(function (m) { out += s.slice(from, m.at); from = m.at + m.len; }); return out + s.slice(from); }
      /* Vers la note enregistrée. Un seul texte et rien d'autre : la note garde exactement la forme d'avant (sans « blocks »). */
      function sync() {
        var u = [];
        units().forEach(function (b) {
          var c = bare(b), last = u[u.length - 1];
          if (c.type === 'text' && last && last.type === 'text') {
            var off = last.text.length + 1; last.text += '\n' + c.text;
            if (c.marks) last.marks = (last.marks || []).concat(c.marks.map(function (at) { return at + off; }));
          } else u.push(c);
        });
        /* Un appel de note posé par mégarde, sans un mot ni dans le texte ni dans la note : la note reste vide. */
        var hollow = foot.length > 0 && !loose.length && foot.every(function (f) { return !f.text.trim(); }) &&
          blocks.every(function (b) { return b.type === 'text' ? !unmarked(b).trim() : (b.type !== 'photo' && !flat([b])); });
        if (!u.length || hollow || (u.length === 1 && u[0].type === 'text' && !foot.length && !loose.length)) {
          delete e.blocks; delete e.foot; delete e.foot_off; e.text = u.length && !hollow ? u[0].text : ''; return;
        }
        function feet(list) { return list.map(function (f) { return {id: f.id, text: f.text}; }); }
        e.blocks = u;
        if (foot.length) e.foot = feet(foot); else delete e.foot;
        if (loose.length) e.foot_off = feet(loose); else delete e.foot_off;
        e.text = flat(u, foot, loose);
      }
      function grow(el) { el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px'; }
      function growAll() { Array.prototype.forEach.call(box.querySelectorAll('textarea'), grow); }
      function attOf(b) { return e.att.filter(function (x) { return x.id === b.att; })[0] || null; }
      function isDraw(b) { var a = b.type === 'photo' ? attOf(b) : null; return !!a && !!a.draw; }
      function isNet(b) { var a = b.type === 'photo' ? attOf(b) : null; return !!a && !a.draw && hasNet(a); }
      function blockName(b) { return b.type === 'quote' ? t('quote') : (b.type === 'place' ? t('place') : (b.type === 'table' ? t('table') : (isDraw(b) ? t('drawT') : (isNet(b) ? t('netT') : t('photo'))))); }
      /* Un bloc redessiné seul (une ligne ou une colonne de plus), sans toucher au reste de la note. */
      function repaint(b) { var el = blockEl(b); box.replaceChild(el, els[b.id]); els[b.id] = el; sync(); touch(); paintCount(); shareBtn.disabled = sharing || isEmpty(e); return el; }
      function tableEl(b, more, menu, name) {
        b.rows = tableRows(b);
        var cur = b.cur || [b.rows.length - 1, b.rows[0].length - 1]; delete b.cur;
        function at() { return [Math.min(cur[0], b.rows.length - 1), Math.min(cur[1], b.rows[0].length - 1)]; }
        function again(r, c, toastKey, was) {
          b.cur = [r, c]; repaint(b);
          if (toastKey) toast(t(toastKey), t('undo'), function () { if (gone || !find(b.id)) return; b.rows = was; b.cur = [r, c]; repaint(b); });
        }
        var table = h('table', null, h('tbody', null, b.rows.map(function (row, r) {
          return h('tr', null, row.map(function (v, c) {
            return h(b.head && r === 0 ? 'th' : 'td', null, h('input', {type: 'text', value: v, 'aria-label': t('cellL').replace('{r}', r + 1).replace('{c}', c + 1), 'data-b': b.id, 'data-r': String(r), 'data-c': String(c),
              autocomplete: 'off', maxlength: '200', enterkeyhint: 'next', onfocus: function () { cur = [r, c]; }}));
          }));
        })));
        function act(cls, ic, label, short, off, fn) { return h('button', {type: 'button', class: cls, 'aria-label': label, title: label, disabled: off, onclick: fn}, icon(ic), short); }
        var acts = h('div', {class: 'tbl-acts'},
          act('add-row', 'plus', t('addRow'), t('rowS'), b.rows.length >= MAX_ROWS, function () { b.rows.push(b.rows[0].map(function () { return ''; })); again(b.rows.length - 1, at()[1]); }),
          act('add-col', 'plus', t('addCol'), t('colS'), b.rows[0].length >= MAX_COLS, function () { b.rows.forEach(function (r) { r.push(''); }); again(at()[0], b.rows[0].length - 1); }),
          act('del-row', 'trash', t('delRow'), t('rowS'), b.rows.length <= 1, function () {
            var r = at()[0], c = at()[1], was = clone(b.rows), full = b.rows[r].join('').trim();
            b.rows.splice(r, 1); again(r, c, full ? 'goneRow' : '', was);
          }),
          act('del-col', 'trash', t('delCol'), t('colS'), b.rows[0].length <= 1, function () {
            var r = at()[0], c = at()[1], was = clone(b.rows), full = b.rows.map(function (x) { return x[c]; }).join('').trim();
            b.rows.forEach(function (x) { x.splice(c, 1); }); again(r, c, full ? 'goneCol' : '', was);
          }));
        var headIn = h('input', {type: 'checkbox', checked: !!b.head, onchange: function () { b.head = headIn.checked; b.cur = at(); repaint(b); }});
        return [h('div', {class: 'blk-head'}, icon('table'), h('span', {class: 'blk-t', text: name}), more), menu,
          h('div', {class: 'tbl-wrap'}, table), h('label', {class: 'tbl-head'}, headIn, h('span', {text: t('headRow')})), acts];
      }
      function blockEl(b) {
        var name = blockName(b), body;
        var upB = h('button', {type: 'button', class: 'up', onclick: function () { moveBlock(b, -1); }}, icon('up'), t('up'));
        var downB = h('button', {type: 'button', class: 'down', onclick: function () { moveBlock(b, 1); }}, icon('down'), t('down'));
        var delB = h('button', {type: 'button', class: 'del', onclick: function (ev) { removeBlock(b, ev.detail === 0); }}, icon(b.type === 'photo' ? 'intext' : 'trash'), t(b.type === 'photo' ? 'fromText' : 'delB'));
        var menu = h('div', {class: 'blk-menu', role: 'group', 'aria-label': name, hidden: true}, upB, downB, delB);
        var more = h('button', {type: 'button', class: 'blk-more', 'aria-label': t('blkMore') + colon() + name, title: t('blkMore'), 'aria-expanded': 'false', onclick: function () {
          var open = menu.hidden, u = units(), i = u.indexOf(b);
          menu.hidden = !open; more.setAttribute('aria-expanded', open ? 'true' : 'false');
          upB.disabled = i <= 0; downB.disabled = i < 0 || i >= u.length - 1;
        }}, icon('dots'));
        if (b.type === 'table') body = tableEl(b, more, menu, name);
        else if (b.type === 'quote') {
          var words = h('textarea', {class: 'bq', rows: '1', placeholder: t('quotePh'), 'aria-label': t('quote'), 'data-b': b.id, 'data-k': 'text'}); words.value = b.text || '';
          body = [h('div', {class: 'blk-head'}, icon('quote'), h('span', {class: 'blk-t', text: name}), more), menu, words,
            h('input', {type: 'text', class: 'bwho', value: b.who || '', placeholder: t('whoPh'), 'aria-label': t('who'), 'data-b': b.id, 'data-k': 'who', autocomplete: 'off', maxlength: '80', enterkeyhint: 'done'})];
        } else if (b.type === 'place') {
          body = [h('div', {class: 'blk-head'}, icon('pinmap'),
            h('input', {type: 'text', value: b.text || '', placeholder: t('placePh'), 'aria-label': t('place'), 'data-b': b.id, 'data-k': 'text', autocomplete: 'off', maxlength: '200', enterkeyhint: 'done'}), more), menu];
        } else {
          /* Sans pièce jointe encore : la photo vient d'être choisie, elle est en cours de préparation. */
          var a = attOf(b), made = !!a && (!!a.draw || hasNet(a)), img = a && a.thumb ? h('img', {src: a.thumb, alt: made ? '' : (a.name || t('photo'))}) : (a ? null : h('span', {class: 'blk-wait', text: t('wait')}));
          if (made && img) img.setAttribute('alt', a.draw ? t('drawT') : netAlt(a.net));
          /* Un dessin ou un schéma se rouvre d'un toucher, pour le continuer. */
          if (made) img = h('button', {type: 'button', class: 'blk-edit', 'aria-label': t(a.draw ? 'drawEdit' : 'netEdit'), title: t(a.draw ? 'drawEdit' : 'netEdit'),
            onclick: function () { if (attOf(b).draw) drawSheet(attOf(b), null); else netSheet(attOf(b), null); }}, img);
          /* Sous un dessin ou un schéma : ce que c'est, en toutes lettres (« Schéma : 5 points, 4 liens »). */
          body = [h('div', {class: 'blk-pic'}, img, more), menu, made ? h('p', {class: 'blk-cap', text: a.draw ? t('drawT') : t('aNet') + colon() + netCount(a.net)}) : null];
        }
        return h('div', {class: 'blk blk-' + b.type + (isDraw(b) ? ' is-draw' : '') + (isNet(b) ? ' is-draw is-net' : ''), role: 'group', 'aria-label': name, 'data-id': b.id}, body);
      }
      var KNOWN = {quote: 1, place: 1, photo: 1, table: 1};
      var painting = false;
      function paintBlocks() {
        var solo = blocks.length === 1, first = true;
        painting = true; box.textContent = ''; painting = false; els = {};
        box.className = 'blocks' + (solo ? ' solo' : '');
        blocks.forEach(function (b) {
          var el;
          if (b.type === 'text') {
            el = h('textarea', {class: 'bt', name: first ? 'text' : null, placeholder: solo ? t('textPh') : t('gapPh'), 'aria-label': t('text'), rows: '1', 'data-b': b.id, 'data-k': 'text'});
            el.value = b.text; first = false;
          } else if (KNOWN[b.type]) el = blockEl(b);
          else return;                  /* bloc d'une version plus récente : gardé tel quel, pas montré */
          els[b.id] = el; box.appendChild(el);
        });
        growAll();
      }
      function paintFoot() {
        footBox.textContent = ''; footBox.hidden = !foot.length && !loose.length;
        if (footBox.hidden) return;
        footBox.appendChild(h('p', {class: 'foots-t', text: t('foots')}));
        foot.forEach(function (f, i) {
          footBox.appendChild(h('div', {class: 'foot-row'}, h('span', {class: 'foot-n', 'aria-hidden': 'true', text: String(i + 1)}),
            h('input', {type: 'text', value: f.text, placeholder: t('footPh'), 'aria-label': t('footN').replace('{n}', i + 1), 'data-f': f.id, autocomplete: 'off', maxlength: '1000', enterkeyhint: 'done'}),
            h('button', {type: 'button', class: 'rm', 'aria-label': t('footDel').replace('{n}', i + 1), onclick: function () { dropFoot(f); }}, icon('close'))));
        });
        /* Les notes sans appel dans le texte : elles ne disparaissent pas, on peut les replacer ou les supprimer. */
        if (loose.length) {
          footBox.appendChild(h('p', {class: 'foot-off', text: t('footOff')}));
          loose.forEach(function (f) {
            footBox.appendChild(h('div', {class: 'foot-row off'}, h('span', {class: 'foot-n', 'aria-hidden': 'true', text: '*'}),
              h('input', {type: 'text', value: f.text, placeholder: t('footPh'), 'aria-label': t('footOffN'), 'data-f': f.id, autocomplete: 'off', maxlength: '1000', enterkeyhint: 'done'}),
              h('button', {type: 'button', class: 'put', 'aria-label': t('footPut'), title: t('footPut'), onmousedown: keep, onclick: function () { putFoot(f, caret()); footChanged(); }}, icon('intext')),
              h('button', {type: 'button', class: 'rm', 'aria-label': t('footOffDel'), onclick: function () { dropFoot(f); }}, icon('close'))));
          });
        }
      }
      /* Après un changement de structure : l'écran, la note, l'enregistrement. */
      function redraw() { tidy(); paintBlocks(); paintFoot(); sync(); touch(); paintAtt(); }
      function focusOn(el, at) {
        if (!el) return;
        try { el.focus({preventScroll: true}); } catch (err) { el.focus(); }
        if (typeof at === 'number' && el.setSelectionRange) el.setSelectionRange(at, at);
      }
      /* Le point d'insertion : le curseur du texte en cours ; sinon le dernier curseur connu ; sinon la fin de la note. */
      function caret() {
        var a = document.activeElement, b = a && a.classList && a.classList.contains('bt') ? find(a.getAttribute('data-b')) : null;
        if (b) return {id: b.id, a: a.selectionStart, b: a.selectionEnd};
        if (mem && find(mem.id)) return {id: mem.id, a: Math.min(mem.a, find(mem.id).text.length), b: Math.min(mem.b, find(mem.id).text.length)};
        b = blocks[blocks.length - 1];
        return {id: b.id, a: b.text.length, b: b.text.length};
      }
      box.addEventListener('focusout', function (ev) {
        var el = ev.target; if (!painting && el && el.classList && el.classList.contains('bt')) mem = {id: el.getAttribute('data-b'), a: el.selectionStart, b: el.selectionEnd};
      });
      /* Un bloc au point d'insertion : le texte en cours est coupé en deux. Rend le texte qui suit le bloc.
         « mid » : le bloc coupe une ligne en deux ; si on le supprime, les deux moitiés se recollent sans saut de ligne. */
      function place(c, nb) {
        var b = find(c.id), i;
        if (!b || b.type !== 'text') { b = blocks[blocks.length - 1]; c = {b: b.text.length}; }
        i = blocks.indexOf(b);
        var at = Math.min(c.b, b.text.length);
        (b.fm || []).forEach(function (m) { if (m.at < at && at < m.at + m.len) at = m.at + m.len; });
        var before = b.text.slice(0, at), after = b.text.slice(at), cut = at, mid = !!before && !!after;
        if (before.slice(-1) === '\n') { before = before.slice(0, -1); mid = false; }
        if (after.charAt(0) === '\n') { after = after.slice(1); cut++; mid = false; }
        var next = tb(after);
        next.fm = (b.fm || []).filter(function (m) { return m.at >= at; }).map(function (m) { return {at: m.at - cut, len: m.len, f: m.f}; });
        b.fm = (b.fm || []).filter(function (m) { return m.at < at; });
        b.text = before;
        if (mid) nb.mid = 1; else delete nb.mid;
        blocks.splice(i + 1, 0, nb, next); blocks = norm(blocks);
        return blocks[blocks.indexOf(nb) + 1];
      }
      function insert(type) {
        var nb = {id: bid(), type: type, text: ''}; if (type === 'quote') nb.who = '';
        if (type === 'table') nb = {id: nb.id, type: type, head: true, rows: [['', '', ''], ['', '', ''], ['', '', '']]};
        var next = place(caret(), nb); mem = {id: next.id, a: 0, b: 0};
        redraw();
        focusOn(els[nb.id].querySelector('textarea, input'));
      }
      function moveBlock(b, dir) {
        var u = units(), i = u.indexOf(b), j = i + dir;
        if (i < 0 || j < 0 || j >= u.length) return;
        u.forEach(function (x) { delete x.mid; });
        u[i] = u[j]; u[j] = b; blocks = norm(joined(u));
        redraw();
        focusOn(els[b.id].querySelector('.blk-more'));
      }
      /* Supprimer, avec « Annuler » pendant quelques secondes. Une photo n'est pas effacée : elle retourne sous le texte. */
      function removeBlock(b, byKeyboard) {
        var i = blocks.indexOf(b), after = null, j, glue = null; if (i < 0) return;
        for (j = i - 1; j >= 0; j--) if (blocks[j].type !== 'text' || blocks[j].text !== '') { after = blocks[j].id; break; }
        var prev = blocks[i - 1], next = blocks[i + 1];
        blocks.splice(i, 1);
        if (b.mid && prev && next && prev.type === 'text' && next.type === 'text' && prev.text && next.text) {
          glue = {a: prev, b: next, at: prev.text.length, head: prev.text, tail: next.text};
          next.fm.forEach(function (m) { prev.fm.push({at: m.at + glue.at, len: m.len, f: m.f}); });
          prev.text += next.text; blocks.splice(blocks.indexOf(next), 1);
        }
        blocks = norm(blocks); redraw();
        var el = toast(t('gone')[isDraw(b) ? 'draw' : (isNet(b) ? 'net' : b.type)], t('undo'), function () {
          if (gone || find(b.id)) return;
          var A = glue ? find(glue.a.id) : null, cut = -1;
          if (A) cut = A.text.indexOf(glue.head) === 0 ? glue.at : (A.text.slice(-glue.tail.length) === glue.tail ? A.text.length - glue.tail.length : -1);
          if (A && cut >= 0) {
            var B = glue.b;
            B.text = A.text.slice(cut); B.fm = A.fm.filter(function (m) { return m.at >= cut; }).map(function (m) { return {at: m.at - cut, len: m.len, f: m.f}; });
            A.fm = A.fm.filter(function (m) { return m.at + m.len <= cut; }); A.text = A.text.slice(0, cut);
            blocks.splice(blocks.indexOf(A) + 1, 0, b, B);
          } else { delete b.mid; blocks.splice(after && find(after) ? blocks.indexOf(find(after)) + 1 : 0, 0, b); }
          blocks = norm(blocks); redraw();
          focusOn(els[b.id].querySelector('.blk-more'));
        });
        if (byKeyboard) { focusOn(el.querySelector('button')); return; }
        /* Le curseur reste dans la note, là où était le bloc. Au doigt, sans ouvrir le clavier : c'est la note qui prend le focus. */
        var near = prev && prev.type === 'text' && find(prev.id) ? prev : (next && find(next.id) ? next : blocks[blocks.length - 1]);
        if (FINE && near && near.type === 'text' && els[near.id]) focusOn(els[near.id], near === prev ? (glue ? glue.at : near.text.length) : 0);
        else focusOn(box);
      }
      /* Notes de bas de page : l'appel « [n] » est dans le texte, la note dans la liste sous le texte. marks() rend les appels
         dans l'ordre de la note ; renumber() réécrit les numéros et range la liste dans le même ordre. */
      function marks() {
        var out = [];
        blocks.forEach(function (b) { if (b.type === 'text') (b.fm || []).forEach(function (m) { out.push({b: b, at: m.at, len: m.len, f: m.f}); }); });
        return out;
      }
      function renumber(list) {
        var kept = list.filter(function (x) { return !x.drop; });
        kept.forEach(function (x, i) { x.to = '[' + (i + 1) + ']'; });
        blocks.forEach(function (b) {
          if (b.type !== 'text') return;
          var mine = list.filter(function (x) { return x.b === b; }); if (!mine.length) { b.fm = []; return; }
          var el = els[b.id], live = !!el && document.activeElement === el, s = b.text, out = '', from = 0, fm = [];
          var sel = live ? {a: el.selectionStart, b: el.selectionEnd} : (mem && mem.id === b.id ? mem : null), da = 0, db = 0;
          mine.forEach(function (x) {
            var to = x.drop ? '' : x.to, d = to.length - x.len;
            out += s.slice(from, x.at); if (!x.drop) fm.push({at: out.length, len: to.length, f: x.f});
            out += to; from = x.at + x.len;
            if (sel && x.at + x.len <= sel.a) da += d;
            if (sel && x.at + x.len <= sel.b) db += d;
          });
          out += s.slice(from); b.fm = fm;
          if (sel && !live) mem = {id: b.id, a: sel.a + da, b: sel.b + db};
          if (out === s) return;
          b.text = out;
          if (el && el.value !== out) { el.value = out; if (live) el.setSelectionRange(sel.a + da, sel.b + db); grow(el); }
        });
        foot = kept.map(function (x) { return x.f; });
      }
      /* Après un changement de structure : une note qui n'a plus d'appel passe dans « loose », les numéros se suivent. */
      function tidy() {
        var list = marks();
        foot.forEach(function (f) { if (f.text.trim() && loose.indexOf(f) < 0 && !list.some(function (x) { return x.f === f; })) loose.push(f); });
        renumber(list);
      }
      /* Après une frappe dans le texte b : les appels suivent le texte. Un appel emporté par une coupe ou une sélection effacée
         ne supprime pas sa note : elle attend dans « loose », et retrouve sa place si son appel revient (« Coller »). */
      function retrack(b, now, composing) {
        var old = b.text, fm = b.fm || [];
        b.text = now;
        if (old === now || (!fm.length && !loose.some(function (o) { return !!o.was; }))) return;
        var p = 0, s = 0, max = Math.min(old.length, now.length);
        while (p < max && old.charCodeAt(p) === now.charCodeAt(p)) p++;
        while (s < max - p && old.charCodeAt(old.length - 1 - s) === now.charCodeAt(now.length - 1 - s)) s++;
        var oldEnd = old.length - s, newEnd = now.length - s, d = now.length - old.length, taken = [], keep = [], lost = [], shaken = false;
        function free(at, len) { return at >= 0 && at + len <= now.length && !taken.some(function (r) { return at < r[1] && at + len > r[0]; }); }
        function seek(lab) {
          var k = now.indexOf(lab, p);
          while (k >= 0 && k + lab.length <= newEnd) { if (free(k, lab.length)) return k; k = now.indexOf(lab, k + 1); }
          return -1;
        }
        function hold(at, len, f) { taken.push([at, at + len]); keep.push({at: at, len: len, f: f}); }
        var hit = fm.filter(function (m) {
          if (m.at + m.len <= p) { hold(m.at, m.len, m.f); return false; }
          if (m.at >= oldEnd) { hold(m.at + d, m.len, m.f); return false; }
          return true;
        });
        hit.forEach(function (m) {
          var lab = old.substr(m.at, m.len), at = -1;
          shaken = true;
          if (now.substr(m.at + d, m.len) === lab && free(m.at + d, m.len)) at = m.at + d;
          else if (now.substr(m.at, m.len) === lab && free(m.at, m.len)) at = m.at;
          else at = seek(lab);
          if (at >= 0) hold(at, m.len, m.f); else { m.f.was = lab; lost.push(m.f); }
        });
        loose.slice().forEach(function (o) {
          var k = o.was ? seek(o.was) : -1; if (k < 0) return;
          hold(k, o.was.length, o); loose = loose.filter(function (y) { return y !== o; }); delete o.was; shaken = true;
        });
        keep.sort(function (x, y) { return x.at - y.at; }); b.fm = keep;
        lost.forEach(function (f) { if (f.text.trim()) loose.push(f); });
        if (!shaken) return;
        if (composing) { owed = true; return; }
        renumber(marks()); paintFoot();
      }
      /* Une note (nouvelle ou rendue par « Annuler ») au point c : son appel prend le numéro de sa place. */
      function putFoot(f, c) {
        var b = find(c.id); if (!b || b.type !== 'text') { c = caret(); b = find(c.id); }
        var list = marks(), bi = blocks.indexOf(b), at = Math.min(c.b, b.text.length), k = 0;
        loose = loose.filter(function (y) { return y !== f; }); delete f.was;
        list.forEach(function (x) { if (x.b === b && x.at < at && at < x.at + x.len) at = x.at + x.len; });
        while (k < list.length && (blocks.indexOf(list[k].b) < bi || (list[k].b === b && list[k].at + list[k].len <= at))) k++;
        list.splice(k, 0, {b: b, at: at, len: 0, f: f});
        if (document.activeElement !== els[b.id]) mem = {id: b.id, a: at, b: at};
        else els[b.id].setSelectionRange(at, at);
        renumber(list);
        return foot.indexOf(f);
      }
      function footChanged() { paintFoot(); sync(); touch(); paintCount(); shareBtn.disabled = sharing || isEmpty(e); }
      function addFoot() {
        var k = putFoot({id: bid(), text: ''}, caret());
        /* Le curseur restera juste après l'appel : Entrée, dans la note, y ramène. */
        var a = document.activeElement; if (a && a.classList && a.classList.contains('bt')) mem = {id: a.getAttribute('data-b'), a: a.selectionStart, b: a.selectionEnd};
        footChanged();
        focusOn(footBox.querySelectorAll('input')[k]);
      }
      function dropFoot(f) {
        var wasLoose = loose.indexOf(f) >= 0, list = marks(), x = list.filter(function (m) { return m.f === f; })[0];
        var where = x ? {id: x.b.id, a: x.at, b: x.at} : null;
        if (x) x.drop = true;
        renumber(list); loose = loose.filter(function (y) { return y !== f; }); footChanged();
        toast(t('gone').foot, t('undo'), function () {
          if (gone || foot.indexOf(f) >= 0 || loose.indexOf(f) >= 0) return;
          if (wasLoose) loose.push(f); else putFoot(f, where || caret());
          footChanged();
        });
      }
      /* Effacer d'un coup l'appel « [n] » que le curseur touche, au lieu d'en laisser un morceau : c'est supprimer la note
         (« Annuler » la rend). */
      box.addEventListener('beforeinput', function (ev) {
        var el = ev.target, back = ev.inputType === 'deleteContentBackward', fwd = ev.inputType === 'deleteContentForward';
        if (!foot.length || !(back || fwd) || !el.classList || !el.classList.contains('bt') || el.selectionStart !== el.selectionEnd) return;
        var b = find(el.getAttribute('data-b')), c = el.selectionStart;
        var x = marks().filter(function (m) { return m.b === b && (back ? m.at + m.len === c : m.at === c); })[0];
        if (!x) return;
        ev.preventDefault(); dropFoot(x.f);
      });
      box.addEventListener('compositionend', function (ev) {
        if (ev.target && ev.target.classList.contains('bt')) setTimeout(function () { if (gone) return; if (owed) { owed = false; renumber(marks()); paintFoot(); } sync(); }, 0);
      });
      /* Entrée dans un champ d'une ligne (qui parle, lieu, note) : on revient au texte au lieu de fermer la note. */
      function lineEnter(ev) {
        var el = ev.target; if (ev.key !== 'Enter' || !el || el.tagName !== 'INPUT') return;
        ev.preventDefault();
        if (el.getAttribute('data-f')) { var c = caret(); focusOn(els[c.id], c.b); return; }
        var b = find(el.getAttribute('data-b')), next = b ? blocks[blocks.indexOf(b) + 1] : null;
        if (b && el.hasAttribute('data-r')) {
          var below = els[b.id].querySelectorAll('tr')[Number(el.getAttribute('data-r')) + 1];
          if (below) { focusOn(below.querySelectorAll('input')[Number(el.getAttribute('data-c'))]); return; }
        }
        if (next && els[next.id]) focusOn(els[next.id], 0);
      }
      box.addEventListener('keydown', lineEnter); footBox.addEventListener('keydown', lineEnter);
      /* L'heure du téléphone, à l'instant du toucher, là où se trouve le curseur ; à la ligne si le curseur n'est pas en début
         de ligne. Le curseur reste dans le texte, juste après l'heure : le clavier ne se referme pas. */
      function stamp() {
        var c = caret(), ta = els[c.id], v = ta.value, a = c.a, b = c.b;
        if (typeof a !== 'number' || typeof b !== 'number' || a > b) a = b = v.length;
        /* Le curseur est au milieu d'un appel de note : l'heure se pose après lui, sans le couper. */
        ((find(c.id) || {}).fm || []).forEach(function (m) { if (m.at < a && a < m.at + m.len) a = m.at + m.len; if (m.at < b && b < m.at + m.len) b = m.at + m.len; });
        /* Une espace suit déjà le curseur : on la garde comme séparateur au lieu d'en ajouter une seconde. */
        var spaced = v.charAt(b) === ' ';
        var s = (a > 0 && v.charAt(a - 1) !== '\n' ? '\n' : '') + fmtTime(new Date().toISOString()).replace(/[\u00a0\u202f]/g, ' ') + (spaced ? '' : ' ');
        var to = a + s.length + (spaced ? 1 : 0);
        try { ta.focus({preventScroll: true}); } catch (e) { ta.focus(); }
        if (ta.setRangeText) ta.setRangeText(s, a, b, 'end'); else ta.value = v.slice(0, a) + s + v.slice(b);
        ta.setSelectionRange(to, to);
        ta.dispatchEvent(new Event('input', {bubbles: true}));
      }
      /* « 312 mots · 2 photos · 1 audio » : une seule ligne, de hauteur fixe. */
      var count = h('p', {class: 'count'});
      function paintCount() {
        var n = {photo: 0, draw: 0, net: 0, audio: 0, file: 0}, words = [];
        e.att.forEach(function (a) { n[a.draw ? 'draw' : (hasNet(a) ? 'net' : (a.kind === 'photo' ? 'photo' : (a.kind === 'audio' ? 'audio' : 'file')))]++; });
        blocks.forEach(function (b) { if (b.type === 'table') words.push(tableRows(b).map(function (r) { return r.join(' '); }).join(' ')); else if (IN_TEXT[b.type]) words.push(b.type === 'text' && foot.length ? b.text.replace(/\[\d{1,3}\]/g, ' ') : (b.text || '')); });
        foot.forEach(function (f) { words.push(f.text); });
        var bits = [plural((words.join(' ').match(/\S+/g) || []).length, t('nWords'))];
        if (n.photo) bits.push(plural(n.photo, t('nPhotos')));
        if (n.draw) bits.push(plural(n.draw, t('nDraw')));
        if (n.net) bits.push(plural(n.net, t('nNet')));
        if (n.audio) bits.push(plural(n.audio, t('nAudio')));
        if (n.file) bits.push(plural(n.file, t('nFiles')));
        count.textContent = bits.join(' · ');
      }
      /* Dessin : une feuille plein écran. a : le dessin à continuer (ou null) ; into : où le poser dans le texte.
         Fermer la feuille, de quelque façon que ce soit, garde le dessin. */
      function drawSheet(a, into) {
        var list = a && Array.isArray(a.strokes) ? clone(a.strokes) : [], redo = [], dirty = false, pen = 0, wide = 1, cur = null, pid = null, raf = 0;
        /* Le dessin s'enregistre à mesure : un instant après chaque trait, et tout de suite si la page s'en va. */
        var id = a ? a.id : uuid(), had = !!a, cleared = false, tmr = null;
        function save() {
          clearTimeout(tmr);
          var strokes = live();
          if (!dirty || gone || !strokes.length) return;
          dirty = false;
          savePicture(id, into, function (c) { paintPaper(c, strokes); }, {draw: true, strokes: strokes}, t('aDraw'));
        }
        function moved() { dirty = true; clearTimeout(tmr); tmr = setTimeout(save, 700); }
        function stash() { var strokes = live(); if (dirty && strokes.length && !gone) picDraft(id, {draw: true, strokes: strokes}, t('aDraw')); }
        function keys(ev) {
          if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
          var k = String(ev.key).toLowerCase();
          if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); undoB.click(); }
          else if ((k === 'z' && ev.shiftKey) || k === 'y') { ev.preventDefault(); redoB.click(); }
        }
        var canvas = h('canvas', {class: 'draw', width: PAPER.w, height: PAPER.h, role: 'img', 'aria-label': t('drawArea')});
        var under = document.createElement('canvas'); under.width = PAPER.w; under.height = PAPER.h;
        var stage = h('div', {class: 'draw-stage'}, canvas);
        /* « Tout effacer » est un pas comme un autre ({x: 1}) : « Annuler » rend le dessin. */
        function live() { var k = list.length - 1; while (k >= 0 && !list[k].x) k--; return list.slice(k + 1); }
        function show() { raf = 0; var ctx = canvas.getContext('2d'); ctx.drawImage(under, 0, 0); if (cur) strokePath(ctx, cur); }
        function settle() {
          paintPaper(under, live()); show();
          canvas.setAttribute('data-strokes', String(live().length)); undoB.disabled = !list.length; redoB.disabled = !redo.length;
        }
        function at(ev) { var r = canvas.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) * PAPER.w / (r.width || 1)), Math.round((ev.clientY - r.top) * PAPER.h / (r.height || 1))]; }
        function add(ev) { var q = at(ev), p = cur.p, n = p.length; if (Math.abs(q[0] - p[n - 2]) + Math.abs(q[1] - p[n - 1]) >= 3) p.push(q[0], q[1]); }
        function end(ev) {
          if (ev.pointerId !== pid) return;
          pid = null;
          if (cur) { list.push(cur); cur = null; redo = []; settle(); moved(); }
        }
        canvas.addEventListener('pointerdown', function (ev) {
          if (pid !== null || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
          ev.preventDefault(); pid = ev.pointerId;
          try { canvas.setPointerCapture(pid); } catch (err) { /* le trait suit quand même tant que le doigt reste sur la feuille */ }
          cur = {c: pen < PENS.length ? pen : 0, w: pen < PENS.length ? WIDTHS[wide] : WIDTHS[wide] * 3, p: at(ev)}; if (pen >= PENS.length) cur.e = 1;
          show();
        });
        canvas.addEventListener('pointermove', function (ev) {
          if (ev.pointerId !== pid || !cur) return;
          ev.preventDefault();
          var evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : []; if (!evs.length) evs = [ev];
          evs.forEach(add); if (!raf) raf = requestAnimationFrame(show);
        });
        canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
        function radios(cls, name, label, items, value, pick) {
          return h('div', {class: cls, role: 'radiogroup', 'aria-label': label}, items.map(function (it, i) {
            return h('label', {title: it[0]}, h('input', {type: 'radio', name: name, value: String(i), checked: i === value, 'aria-label': it[0], onchange: function () { pick(i); }}), h('span', {class: it[1]}, it[2] || null));
          }));
        }
        var pens = radios('draw-pens', 'pen', t('pen'), t('pens').map(function (n, i) { return [n, 'sw sw-' + i]; }).concat([[t('eraser'), 'sw sw-e', icon('eraser')]]), pen, function (i) { pen = i; });
        var widths = radios('draw-widths', 'wide', t('widthL'), t('widths').map(function (n, i) { return [n, 'wd wd-' + i]; }), wide, function (i) { wide = i; });
        var undoB = h('button', {type: 'button', class: 'undo', onclick: function () { if (list.length) { redo.push(list.pop()); settle(); moved(); } }}, icon('undo'), t('undo'));
        var redoB = h('button', {type: 'button', class: 'redo', onclick: function () { if (redo.length) { list.push(redo.pop()); settle(); moved(); } }}, icon('redo'), t('redo'));
        var clearB = h('button', {type: 'button', class: 'clear', onclick: function () {
          if (!live().length || !window.confirm(t('clearQ'))) return;
          list.push({x: 1}); redo = []; cleared = true; settle(); moved();
        }}, icon('trash'), t('clear'));
        function fit() {
          var r = stage.getBoundingClientRect(), k = Math.min(r.width / PAPER.w, r.height / PAPER.h);
          if (k > 0) { canvas.style.width = Math.floor(PAPER.w * k) + 'px'; canvas.style.height = Math.floor(PAPER.h * k) + 'px'; }
        }
        openSheet(t('drawT'), [stage, h('div', {class: 'draw-tools'}, pens, widths, h('div', {class: 'draw-acts'}, undoB, redoB, clearB),
          h('button', {type: 'button', class: 'btn draw-done', onclick: closeSheet}, t('done')))]);
        sheet.classList.add('draw-back');
        var watch = window.ResizeObserver ? new ResizeObserver(fit) : null;
        if (watch) watch.observe(stage);
        window.addEventListener('resize', fit);
        document.addEventListener('keydown', keys);
        sheetSave = stash;
        sheetBye = function () {
          sheetSave = null; document.removeEventListener('keydown', keys);
          window.removeEventListener('resize', fit); if (watch) watch.disconnect();
          if (raf) cancelAnimationFrame(raf);
          clearTimeout(tmr);
          if (gone) return;
          /* Feuille vidée (« Tout effacer », ou tous les traits annulés) : le dessin quitte la note. */
          if (live().length) save(); else dropPicture(id, had && !cleared, 'drawGoneQ');
          backTo(id);
        };
        fit(); settle();
      }
      /* Schéma de liens : toucher un endroit vide pose un point et demande son nom ; glisser le déplace ; « Relier » : un point,
         puis un autre ; toucher un point ou un lien permet de le renommer ou de le supprimer. */
      function netSheet(a, into) {
        var net = hasNet(a) ? clone(a.net) : {nodes: [], links: []}, past = [], future = [], dirty = false, sel = null, linking = false, from = null, down = null, pid = null, typed = false;
        var id = a ? a.id : uuid(), had = !!a, tmr = null, nudged = {id: null, at: 0};
        var svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'net'); svg.setAttribute('viewBox', '0 0 ' + NET.w + ' ' + NET.h); svg.setAttribute('role', 'group');
        var stage = h('div', {class: 'draw-stage'}, svg);
        function el(tag, attrs, text) { var x = document.createElementNS(SVGNS, tag), k; for (k in attrs) x.setAttribute(k, attrs[k]); if (text !== undefined) x.textContent = text; return x; }
        /* Le schéma s'enregistre à mesure, comme le dessin. */
        function shot() { var n = clone(net); n.links.forEach(function (l) { if (!l.label) delete l.label; }); return n; }
        function save() {
          clearTimeout(tmr);
          if (!dirty || gone || !net.nodes.length) return;
          var n = shot(), now = attById(id);
          dirty = false;
          if (now && hasNet(now) && same(now.net, n)) return;
          savePicture(id, into, function (c) { netPaint(c, n); }, {net: n}, t('aNet'));
        }
        function moved() { dirty = true; clearTimeout(tmr); tmr = setTimeout(save, 700); }
        function stash() { if (dirty && net.nodes.length && !gone) picDraft(id, {net: shot()}, t('aNet')); }
        function snap() { past.push(clone(net)); if (past.length > 80) past.shift(); future = []; moved(); }
        function back(redo) {
          var a0 = redo ? future : past, b0 = redo ? past : future;
          if (!a0.length) return;
          b0.push(clone(net)); net = a0.pop(); from = null; moved(); pick(null, false);
        }
        function keys(ev) {
          if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.target === labelIn) return;
          var k = String(ev.key).toLowerCase();
          if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); back(false); }
          else if ((k === 'z' && ev.shiftKey) || k === 'y') { ev.preventDefault(); back(true); }
        }
        /* Deux points choisis l'un après l'autre (au doigt, à la souris ou au clavier) : un lien. */
        function linkTap(nid) {
          if (!from || from === nid) from = from ? null : nid;
          else {
            var a0 = from, b0 = nid; from = null;
            if (!net.links.some(function (l) { return (l.a === a0 && l.b === b0) || (l.a === b0 && l.b === a0); })) { snap(); net.links.push({a: a0, b: b0}); }
          }
          render();
        }
        function removeChosen() {
          var c = chosen(); if (!c) return;
          snap();
          if (sel.node) { net.nodes = net.nodes.filter(function (n) { return n !== c; }); net.links = net.links.filter(function (l) { return l.a !== c.id && l.b !== c.id; }); }
          else net.links.splice(sel.link, 1);
          pick(null, false);
        }
        /* Un point de plus sans viser : au clavier, ou quand le doigt ne trouve pas d'endroit vide. */
        function addPoint() {
          if (net.nodes.length >= NET.max) return;
          var spots = [], r, c, best = null;
          for (r = 0; r < 4; r++) for (c = 0; c < 5; c++) spots.push({x: Math.round(NET.w * (c + 0.5) / 5), y: Math.round(30 + (NET.h - 100) * (r + 0.5) / 4)});
          spots.sort(function (p, q) { return (Math.abs(p.x - NET.w / 2) + Math.abs(p.y - NET.h / 2)) - (Math.abs(q.x - NET.w / 2) + Math.abs(q.y - NET.h / 2)); });
          spots.some(function (s) { if (net.nodes.every(function (n) { return Math.abs(n.x - s.x) + Math.abs(n.y - s.y) > 70; })) { best = s; return true; } return false; });
          best = best || {x: NET.w / 2, y: NET.h / 2 - 20};
          snap(); var n = {id: bid(), label: '', x: best.x, y: best.y}; net.nodes.push(n); pick({node: n.id}, true);
        }
        function chosen() { return sel && sel.node ? netNode(net, sel.node) : (sel && typeof sel.link === 'number' ? net.links[sel.link] || null : null); }
        function render() {
          /* Le point (ou le lien) qui avait le focus le retrouve une fois le schéma redessiné. */
          var act = document.activeElement, again = act && act !== svg && svg.contains(act) ? (act.getAttribute('data-id') ? '[data-id="' + act.getAttribute('data-id') + '"]' : '[data-link="' + act.getAttribute('data-link') + '"]') : null;
          while (svg.firstChild) svg.removeChild(svg.firstChild);
          svg.appendChild(el('rect', {x: 0, y: 0, width: NET.w, height: NET.h, fill: '#ffffff', stroke: 'none'}));
          net.links.forEach(function (l, i) {
            var p = netNode(net, l.a), q = netNode(net, l.b); if (!p || !q) return;
            var g = el('g', {class: 'link', 'data-link': String(i), tabindex: 0, role: 'button', 'aria-label': netName(net, p) + ', ' + netName(net, q) + (l.label ? colon() + l.label : '')}), on = !!sel && sel.link === i;
            g.appendChild(el('line', {x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: on ? NET_DOT : NET_LINE, 'stroke-width': on ? 4 : 2}));
            g.appendChild(el('line', {x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: '#000000', 'stroke-opacity': 0, 'stroke-width': 30}));
            g.appendChild(el('text', {x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - 7, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 500, fill: NET_INK, stroke: '#ffffff', 'stroke-width': 5, 'paint-order': 'stroke', 'pointer-events': 'none'}, String(l.label || '')));
            svg.appendChild(g);
          });
          net.nodes.forEach(function (n) {
            var g = el('g', {class: 'node', 'data-id': n.id, tabindex: 0, role: 'button', 'aria-label': netName(net, n), 'aria-pressed': linking ? (from === n.id ? 'true' : 'false') : null}), on = (!!sel && sel.node === n.id) || from === n.id;
            if (!linking) g.removeAttribute('aria-pressed');
            g.appendChild(el('circle', {cx: n.x, cy: n.y, r: 34, fill: '#000000', 'fill-opacity': 0, stroke: 'none'}));
            g.appendChild(el('circle', {class: 'ring', cx: n.x, cy: n.y, r: 24, fill: 'none'}));
            if (on) g.appendChild(el('circle', {cx: n.x, cy: n.y, r: 20, fill: 'none', stroke: NET_DOT, 'stroke-width': 2.5}));
            g.appendChild(el('circle', {cx: n.x, cy: n.y, r: 13, fill: NET_DOT, stroke: 'none'}));
            g.appendChild(el('text', {x: n.x, y: n.y + 36, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 500, fill: String(n.label || '').trim() ? NET_INK : NET_LINE, stroke: '#ffffff', 'stroke-width': 5, 'paint-order': 'stroke', 'pointer-events': 'none', 'aria-hidden': 'true'}, netName(net, n)));
            svg.appendChild(g);
          });
          svg.setAttribute('data-nodes', String(net.nodes.length)); svg.setAttribute('data-links', String(net.links.length));
          svg.setAttribute('aria-label', t('aNet') + colon() + netCount(net));
          var c = chosen();
          labelIn.disabled = !c; delB.disabled = !c; undoB.disabled = !past.length; addB.disabled = net.nodes.length >= NET.max;
          hint.textContent = t((linking ? 'netHintLink' : 'netHint') + (FINE ? 'M' : '')); linkB.setAttribute('aria-pressed', linking ? 'true' : 'false');
          if (again) { var g2 = svg.querySelector(again); if (g2) { try { g2.focus({preventScroll: true}); } catch (err) { g2.focus(); } } }
        }
        /* Clavier : Tab va de point en point ; Entrée renomme (ou choisit, en mode « Relier ») ; les flèches déplacent ; Suppr supprime. */
        svg.addEventListener('keydown', function (ev) {
          var at = hit(ev), n = at && at.node ? netNode(net, at.node) : null, step = ev.shiftKey ? 40 : 10, dx = 0, dy = 0;
          if (!at || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            if (n && linking) linkTap(n.id); else { from = null; pick(at, true); }
            return;
          }
          if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); sel = at; removeChosen(); focusOn(addB); return; }
          if (ev.key === 'ArrowLeft') dx = -step; else if (ev.key === 'ArrowRight') dx = step; else if (ev.key === 'ArrowUp') dy = -step; else if (ev.key === 'ArrowDown') dy = step;
          if (!n || (!dx && !dy)) return;
          ev.preventDefault();
          if (nudged.id !== n.id || Date.now() - nudged.at > 1500) snap(); else moved();
          nudged = {id: n.id, at: Date.now()};
          n.x = Math.max(18, Math.min(NET.w - 18, n.x + dx)); n.y = Math.max(18, Math.min(NET.h - 46, n.y + dy)); render();
        });
        /* Changer de point ou de lien choisi : le champ du nom le suit. */
        function pick(next, focus) {
          sel = next; typed = false; var c = chosen();
          labelIn.disabled = !c; labelIn.value = c ? String(c.label || '') : '';
          render();
          if (c && focus) focusOn(labelIn); else if (!c && document.activeElement === labelIn) labelIn.blur();
        }
        function pt(ev) {
          var r = svg.getBoundingClientRect();
          return {x: Math.max(18, Math.min(NET.w - 18, Math.round((ev.clientX - r.left) * NET.w / (r.width || 1)))), y: Math.max(18, Math.min(NET.h - 46, Math.round((ev.clientY - r.top) * NET.h / (r.height || 1))))};
        }
        function hit(ev) {
          var x = ev.target;
          while (x && x !== svg && x.getAttribute) { if (x.getAttribute('data-id')) return {node: x.getAttribute('data-id')}; if (x.getAttribute('data-link') !== null) return {link: Number(x.getAttribute('data-link'))}; x = x.parentNode; }
          return null;
        }
        svg.addEventListener('pointerdown', function (ev) {
          if (pid !== null || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
          ev.preventDefault(); pid = ev.pointerId; down = {x: ev.clientX, y: ev.clientY, hit: hit(ev), moved: false, typing: document.activeElement === labelIn};
          try { svg.setPointerCapture(pid); } catch (err) { /* sans capture, le geste marche tant que le doigt reste sur le schéma */ }
        });
        svg.addEventListener('pointermove', function (ev) {
          if (ev.pointerId !== pid || !down) return;
          if (!down.moved && Math.abs(ev.clientX - down.x) + Math.abs(ev.clientY - down.y) < 8) return;
          var n = down.hit && down.hit.node && !linking ? netNode(net, down.hit.node) : null;
          if (!down.moved) { down.moved = true; if (n) snap(); }
          if (n) { var p = pt(ev); n.x = p.x; n.y = p.y; render(); }
        });
        function up(ev) {
          if (ev.pointerId !== pid) return;
          var d = down, p = pt(ev); pid = null; down = null;
          if (!d || ev.type === 'pointercancel') { render(); return; }
          if (d.moved) { render(); return; }
          if (d.hit && d.hit.node) {
            if (!linking) { pick({node: d.hit.node}, false); return; }
            linkTap(d.hit.node); return;
          }
          if (d.hit) { from = null; pick({link: d.hit.link}, false); return; }
          /* On était en train d'écrire un nom : toucher le fond le valide (il est déjà gardé) et referme le clavier, sans poser de point. */
          if (d.typing) { from = null; pick(null, false); return; }
          if (linking) { from = null; render(); return; }
          if (net.nodes.length >= NET.max) return;
          snap(); var n = {id: bid(), label: '', x: p.x, y: p.y}; net.nodes.push(n); pick({node: n.id}, true);
        }
        svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
        var hint = h('p', {class: 'net-hint', role: 'status'});
        var labelIn = h('input', {type: 'text', class: 'net-label', name: 'pt-label', placeholder: t('netPh'), autocorrect: 'on', spellcheck: 'false', 'aria-label': t('netLabel'), autocomplete: 'off', autocapitalize: 'sentences', inputmode: 'text', maxlength: '40', enterkeyhint: 'done', disabled: true,
          oninput: function () { var c = chosen(); if (!c) return; if (!typed) { snap(); typed = true; } else moved(); if (labelIn.value || c.x !== undefined) c.label = labelIn.value; else delete c.label; render(); },
          onkeydown: function (ev) {
            if (ev.key !== 'Enter') return;
            /* Le nom est donné : le focus retourne au point (ou au lien), le clavier du téléphone se referme. */
            var was = sel ? (sel.node ? '[data-id="' + sel.node + '"]' : '[data-link="' + sel.link + '"]') : null;
            ev.preventDefault(); ev.stopPropagation(); pick(null, false);
            var g = was ? svg.querySelector(was) : null; if (g) { try { g.focus({preventScroll: true}); } catch (err) { g.focus(); } }
          }});
        var addB = h('button', {type: 'button', class: 'add', 'aria-label': t('netAddL'), title: t('netAddL'), onclick: addPoint}, icon('plus'), t('netAdd'));
        var linkB = h('button', {type: 'button', class: 'link', 'aria-pressed': 'false', onclick: function () { linking = !linking; from = null; pick(null, false); }}, icon('linkto'), t('netLink'));
        var delB = h('button', {type: 'button', class: 'del', disabled: true, onclick: removeChosen}, icon('trash'), t('delB'));
        var undoB = h('button', {type: 'button', class: 'undo', disabled: true, onclick: function () { back(false); }}, icon('undo'), t('undo'));
        function fit() {
          var r = stage.getBoundingClientRect(), k = Math.min(r.width / NET.w, r.height / NET.h);
          if (k > 0) { svg.style.width = Math.floor(NET.w * k) + 'px'; svg.style.height = Math.floor(NET.h * k) + 'px'; }
        }
        openSheet(t('netT'), [h('div', {class: 'net-top'}, labelIn, hint), stage, h('div', {class: 'draw-tools'}, h('div', {class: 'draw-acts net-acts'}, addB, linkB, delB, undoB),
          h('button', {type: 'button', class: 'btn draw-done', onclick: closeSheet}, t('done')))]);
        sheet.classList.add('draw-back');
        var watch = window.ResizeObserver ? new ResizeObserver(fit) : null;
        if (watch) watch.observe(stage);
        window.addEventListener('resize', fit);
        document.addEventListener('keydown', keys);
        sheetSave = stash;
        sheetBye = function () {
          sheetSave = null; document.removeEventListener('keydown', keys);
          window.removeEventListener('resize', fit); if (watch) watch.disconnect();
          clearTimeout(tmr);
          if (gone) return;
          /* Plus un seul point : le schéma quitte la note. */
          if (net.nodes.length) save(); else dropPicture(id, had, 'netGoneQ');
          backTo(id);
        };
        fit(); render();
      }
      function attById(id) { return e.att.filter(function (x) { return x.id === id; })[0] || null; }
      function blockOf(id) { return blocks.filter(function (b) { return b.att === id; })[0] || null; }
      /* La feuille est fermée et le bouton qui l'avait ouverte n'existe plus (le bloc a été redessiné) : le focus va au bloc. */
      function backTo(id) {
        var act = document.activeElement, b = blockOf(id);
        if (act && act !== document.body && document.contains(act)) return;
        if (b && els[b.id]) focusOn(els[b.id].querySelector('.blk-edit'));
      }
      /* Le dessin (ou le schéma) s'écrit dans la note sous l'identifiant id : la première fois il prend sa place dans le texte
         (into), ensuite il se remplace lui-même. */
      function picKey(id) { return UNSAVED_PIC + e.id + ':' + id; }
      /* La copie de secours part avant tout calcul ; elle n'est retirée que par l'enregistrement qui la vaut. */
      function picDraft(id, more, name) { var seq = ++picSeq; picLatest[id] = seq; setLS(picKey(id), JSON.stringify({note: e.id, id: id, name: name, more: more})); return seq; }
      function savePicture(id, into, paint, more, name) {
        var seq = picDraft(id, more, name);
        busy++; uploads++; busyLine.hidden = false;
        queue = queue.then(function () { return makePicture(id, attById(id), paint, more, name); }).then(function (got) {
          if (gone) return;
          return attach(got.att, got.files).then(function () {
            if (picLatest[id] === seq) delLS(picKey(id));
            if (gone) return;
            var b = blockOf(id);
            if (b && els[b.id]) { var el = blockEl(b); box.replaceChild(el, els[b.id]); els[b.id] = el; paintAtt(); }
            else if (!b && into && !inGrid(id)) { var next = place(into, {id: bid(), type: 'photo', att: id}); mem = {id: next.id, a: 0, b: 0}; redraw(); }
            else paintAtt();
            if (!sheet) backTo(id);
          });
        }).catch(fail).then(function () { busy--; uploads--; busyLine.hidden = busy <= 0; });
      }
      function inGrid(id) { return !!grid.querySelector('[data-att="' + id + '"]'); }
      /* Un dessin vidé ou un schéma sans point quitte la note, avec son fichier. ask : on demande d'abord (il existait avant). */
      function dropPicture(id, ask, question) {
        if (document.visibilityState === 'hidden') return;
        picLatest[id] = 0; delLS(picKey(id));
        queue = queue.then(function () {
          if (gone || !attById(id)) return null;
          if (ask && !window.confirm(t(question))) return null;
          blocks = norm(blocks.filter(function (b) { return b.att !== id; }));
          e.att = e.att.filter(function (x) { return x.id !== id; });
          redraw();
          return flush().then(function () { if (!failed) return delFiles([id]); });
        }).catch(fail);
      }
      /* La barre d'insertion, sous le texte. mousedown annulé : un bouton ne prend pas le curseur au texte. */
      function keep(ev) { ev.preventDefault(); }
      function insBtn(cls, ic, label, fn, key) { return h('button', {type: 'button', class: cls, 'aria-label': label, title: label, onmousedown: keep, onclick: fn}, icon(ic), h('span', {'aria-hidden': 'true', text: t('insS')[key]})); }
      var tools = h('div', {class: 'tools'},
        h('div', {class: 'ins', role: 'toolbar', 'aria-label': t('insBar')},
          insBtn('stamp', 'clock', t('stamp'), stamp, 'stamp'),
          h('label', {class: 'ins-b ins-photo', title: t('insPhoto')}, icon('photo'), h('span', {'aria-hidden': 'true', text: t('insS').photo}),
            fileInput({accept: 'image/*', multiple: true, 'aria-label': t('insPhoto')}, function (files) { addFiles(files, caret()); })),
          insBtn('ins-b ins-quote', 'quote', t('insQuote'), function () { insert('quote'); }, 'quote'),
          insBtn('ins-b ins-place', 'pinmap', t('insPlace'), function () { insert('place'); }, 'place'),
          insBtn('ins-b ins-foot', 'foot', t('insFoot'), addFoot, 'foot'),
          insBtn('ins-b ins-draw', 'draw', t('insDraw'), function () { drawSheet(null, caret()); }, 'draw'),
          insBtn('ins-b ins-table', 'table', t('insTable'), function () { insert('table'); }, 'table'),
          insBtn('ins-b ins-net', 'net', t('insNet'), function () { netSheet(null, caret()); }, 'net')),
        count);
      /* Épingler ne change pas le contenu : la note reste « dans l'archive » si elle y était. */
      var pinBtn = h('button', {type: 'button', class: 'btn sec pin', onclick: function () {
        if (e.pinned) delete e.pinned; else e.pinned = true;
        paintPin(); changed = true; status.textContent = t('saving'); status.classList.remove('is-ok'); flush();
      }});
      function paintPin() { pinBtn.textContent = ''; append(pinBtn, [icon('pin'), t(e.pinned ? 'unpin' : 'pin')]); }
      paintPin();
      /* Partager : la fenêtre du téléphone, avec le document Word et les photos si l'appareil sait partager des fichiers ;
         sinon le document Word est téléchargé. Si le téléphone exige un nouveau toucher, une feuille propose les deux. */
      var sharing = false;
      var shareBtn = h('button', {type: 'button', class: 'btn sec share', disabled: isEmpty(e), onclick: function () {
        if (sharing || isEmpty(e)) return;
        sharing = true; working = true; shareBtn.disabled = true;
        queue.then(flush).then(function () { return buildNote(JSON.parse(JSON.stringify(e))); }).then(function (res) {
          var doc = null, set = null, blob = new Blob([res.bytes], {type: DOCX});
          try {
            doc = new File([res.bytes], res.name, {type: DOCX});
            var all = [doc].concat(res.photos.map(function (p) { return new File([p.data], p.name, {type: p.type || 'image/jpeg'}); }));
            if (navigator.share && navigator.canShare) set = navigator.canShare({files: all}) ? all : (navigator.canShare({files: [doc]}) ? [doc] : null);
          } catch (err) { set = null; }
          function get() { saveAs(blob, res.name); toast(t('wordSaved')); }
          if (!set) { get(); return null; }
          var data = {files: set, title: titleOf(e)};
          return navigator.share(data).catch(function (err) {
            if (err && err.name === 'AbortError') return;
            if (gone || !document.contains(shareBtn)) return;
            openSheet(t('noteReady'), [h('p', {class: 'fileline', text: res.name + ' · ' + fmtSize(blob.size)}),
              h('button', {type: 'button', class: 'btn wide', onclick: function () { navigator.share(data).then(closeSheet, function (e2) { if (!e2 || e2.name !== 'AbortError') get(); }); }}, icon('share'), t('shareGo')),
              h('a', {class: 'btn sec wide', href: URL.createObjectURL(blob), download: res.name, onclick: function () { setTimeout(closeSheet, 0); }}, t('wordGet'))]);
          });
        }).catch(fail).then(function () { sharing = false; working = false; shareBtn.disabled = isEmpty(e); });
      }}, icon('share'), t('shareNote'));
      var whenIn = h('input', {type: 'datetime-local', name: 'when', value: localInput(e.created_at)});
      var placeIn = h('input', {type: 'text', name: 'place', value: e.place, placeholder: t('placePh'), autocomplete: 'off', maxlength: '200'});
      var folderIn = h('input', {type: 'text', name: 'folder', value: e.folder, placeholder: t('folderPh'), autocomplete: 'off', list: 'folders', maxlength: '80'});
      var folderList = h('datalist', {id: 'folders'});
      allItems().then(function (xs) { var s = {}; xs.forEach(function (x) { if (x.folder && !s[x.folder]) { s[x.folder] = 1; folderList.appendChild(h('option', {value: x.folder})); } }); });
      var grid = h('div', {class: 'att'}), busyLine = h('p', {class: 'note busy', hidden: true, text: t('wait')});
      function paintAtt() {
        var inText = {};
        blocks.forEach(function (b) { if (b.att) inText[b.att] = 1; });
        grid.textContent = '';
        e.att.forEach(function (a) {
          if (inText[a.id]) return;
          var rm = h('button', {type: 'button', class: 'rm', 'aria-label': t('remove') + ' : ' + (a.name || a.kind), onclick: function () {
            if (!window.confirm(t('removeQ'))) return;
            e.att = e.att.filter(function (x) { return x.id !== a.id; }); sync(); paintAtt(); touch();
            flush().then(function () { return delFiles([a.id]); }).catch(fail);
          }}, icon('close'));
          if (a.kind === 'photo') grid.appendChild(h('div', {class: 'ph', 'data-att': a.id}, a.thumb ? h('img', {src: a.thumb, alt: a.name || t('photo')}) : null, rm,
            h('button', {type: 'button', class: 'totext', 'aria-label': t('toText') + colon() + (a.name || t('photo')), onclick: function () {
              var next = place(caret(), {id: bid(), type: 'photo', att: a.id}); mem = {id: next.id, a: 0, b: 0}; redraw();
            }}, icon('intext'), h('span', {text: t('toTextS')}))));
          else grid.appendChild(h('div', {class: 'fl-row'}, h('span', {class: 'tag'}, icon(a.kind === 'audio' ? 'audio' : 'document')),
            h('span', {class: 'body'}, h('span', {class: 'l1', text: a.name || T[lang].types[a.kind === 'audio' ? 'audio' : 'document']}), h('span', {class: 'l2', text: fmtSize(a.size)})), rm));
        });
        grid.hidden = !grid.firstChild;
        shareBtn.disabled = sharing || isEmpty(e); paintCount();
      }
      /* into : le point d'insertion dans le texte (barre d'insertion) ; sans lui, la photo se range sous le texte. */
      function addFiles(files, into) {
        var act = document.activeElement, inNote = !sheet && (!act || act === document.body || box.contains(act)), last = null;
        files.forEach(function (f) {
          var id = uuid(), key = null, pend = null;
          if (f.size <= MAX_FILE && intakePut({id: INTAKE + id, note: e.id, type: e.type, att: id, file: f, at: Date.now()})) key = INTAKE + id;
          /* Une photo insérée dans le texte y prend sa place tout de suite ; son image arrive quand elle est prête. */
          if (into && looksImage(f) && f.size <= MAX_FILE) {
            pend = {id: bid(), type: 'photo', att: id};
            last = place(into, pend); into = {id: last.id, a: 0, b: 0}; mem = into;
          }
          busy++; uploads++; busyLine.hidden = false;
          queue = queue.then(function () { return ingest(f, id); }).then(function (got) {
            if (gone) return;
            return attach(got.att, got.files, key ? [key] : []).then(function () {
              key = null;
              if (gone) return;
              var b = pend && find(pend.id) ? pend : null;
              if (b && els[b.id]) { var el = blockEl(b); box.replaceChild(el, els[b.id]); els[b.id] = el; }
              paintAtt();
            });
          }).catch(function (err) {
            if (pend && find(pend.id)) { blocks = norm(blocks.filter(function (x) { return x !== pend; })); redraw(); }
            if (err && (err.message === 'tooBig' || err.message === 'badImage')) toast(t(err.message)); else fail(err);
          }).then(function () { if (key) intakeDrop(key); busy--; uploads--; busyLine.hidden = busy <= 0; });
        });
        /* Le curseur revient dans le texte, juste sous la photo : le bloc suivant ira là. */
        if (last) { redraw(); if (inNote && els[last.id]) focusOn(els[last.id], 0); }
      }
      var more = h('details', {class: 'more'}, h('summary', null, t('more')), h('div', {class: 'more-body'},
        h('p', {class: 'hint', text: t('moreHint')}),
        h('div', {class: 'lab'}, h('span', {class: 'fl', text: t('kind')}), seg('kind', [['observation', t('observation')], ['interpretation', t('interpretation')], ['reflexivite', t('reflexivite')]], e.kind, t('kind'))),
        field(t('link'), h('input', {type: 'text', name: 'link', value: e.link, placeholder: t('linkPh'), autocapitalize: 'characters', autocomplete: 'off', maxlength: '80'}), t('linkHint')),
        h('div', {class: 'lab'}, h('span', {class: 'fl', text: t('people')}), seg('people', [['yes', t('yes')], ['no', t('no')], ['unknown', t('unknown')]], e.people, t('people'))),
        e.type === 'document' ? field(t('docType'), h('select', {name: 'doc_type'}, [['consent', t('dConsent')], ['notice', t('dNotice')], ['other', t('dOther')]].map(function (o) {
          return h('option', {value: o[0], selected: o[0] === e.doc_type}, o[1]);
        }))) : null));
      var form = h('form', {novalidate: true, class: 'entry'},
        titleIn, field(t('when'), whenIn), h('div', {class: 'writing'}, box, footBox, tools), grid, busyLine,
        /* Trois gestes distincts : l'appareil photo, la galerie, un fichier. Aucun n'est imposé. */
        h('div', {class: 'adders'},
          h('label', {class: 'filebtn camera'}, icon('photo'), h('span', {text: t('addCamera')}), fileInput({accept: 'image/*', capture: 'environment', 'aria-label': t('addCamera')}, addFiles)),
          h('label', {class: 'filebtn gallery'}, icon('gallery'), h('span', {text: t('addPhoto')}), fileInput({accept: 'image/*', multiple: true, 'aria-label': t('addPhoto')}, addFiles)),
          h('label', {class: 'filebtn sec'}, icon('clip'), h('span', {text: t('addFile')}), fileInput({multiple: true, 'aria-label': t('addFile')}, addFiles))),
        h('p', {class: 'note', text: t('gps') + ' ' + t('fileHint')}),
        field(t('place'), placeIn, t('placeHint')),
        field(t('folder'), folderIn, t('folderHint')), folderList,
        more,
        h('div', {class: 'acts'}, pinBtn, shareBtn),
        h('button', {class: 'btn', type: 'submit'}, t('done')),
        h('p', {class: 'note center', text: t('autosave')}),
        h('button', {class: 'btn danger', type: 'button', onclick: function () {
          if (!window.confirm(t('delQ'))) return;
          gone = true; clearTimeout(timer); delLS(UNSAVED + e.id); dropPics(e.id);
          chain.then(function () { return queue; }).then(function () { return delEntry(e); }).then(function () { delLS(UNSAVED + e.id); dropPics(e.id); toast(t('deleted')); toList(); }).catch(fail);
        }}, t('del')));
      form.addEventListener('input', function (ev) {
        var el = ev.target, blk = el && el.getAttribute ? find(el.getAttribute('data-b')) : null, fid = el && el.getAttribute ? el.getAttribute('data-f') : null;
        if (blk) {
          if (el.hasAttribute('data-r')) blk.rows[Number(el.getAttribute('data-r'))][Number(el.getAttribute('data-c'))] = el.value;
          else if (blk.type === 'text') retrack(blk, el.value, ev.isComposing);
          else blk[el.getAttribute('data-k')] = el.value;
          if (el.tagName === 'TEXTAREA') grow(el);
        }
        if (fid) foot.concat(loose).forEach(function (f) { if (f.id === fid) f.text = el.value; });
        sync();
        e.title = titleIn.value; e.place = placeIn.value.trim(); e.folder = folderIn.value.trim();
        /* Seul le champ de date change la date : sinon l'heure exacte (secondes) est gardée, et l'ordre des notes avec elle. */
        if (ev.target === whenIn && whenIn.value) { var d = new Date(whenIn.value); if (!isNaN(d.getTime()) && d.getFullYear() >= 2000 && d.getFullYear() <= 2100) e.created_at = d.toISOString(); }
        e.kind = val(form, 'kind') || e.kind; e.link = val(form, 'link'); e.people = val(form, 'people') || e.people;
        if (form.elements.doc_type) e.doc_type = val(form, 'doc_type') || e.doc_type;
        touch(); shareBtn.disabled = sharing || isEmpty(e); paintCount();
        if (blk && el.tagName === 'TEXTAREA' && el.selectionEnd >= el.value.length - 1) reveal(el, true);
      });
      form.addEventListener('focusin', function (ev) {
        var el = ev.target; if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.type === 'file' || el.type === 'radio') return;
        setTimeout(function () { if (document.activeElement === el && !el.classList.contains('bt')) reveal(el); }, 350);
      });
      /* « Terminé » : la note ne se ferme, et « Enregistré » ne se dit, qu'une fois l'écriture réussie. */
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        queue.then(flush).then(function () {
          if (gone || !alive) return;
          if (failed) { toast(t('error')); return; }
          if (!isEmpty(e)) toast(t('saved'));
          toList();
        });
      });
      function showFields() {
        titleIn.value = e.title || ''; placeIn.value = e.place || ''; folderIn.value = e.folder || ''; whenIn.value = localInput(e.created_at);
        ['kind', 'people', 'link', 'doc_type'].forEach(function (k) { if (form.elements[k]) form.elements[k].value = e[k] || ''; });
        paintPin();
      }
      titleIn.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); focusOn(els[blocks[0].id]); } });
      shell({back: '#/', onback: function (ev) { ev.preventDefault(); toList(); }, right: status, cls: 'is-entry', h1: found ? titleOf(e) : t('newNote')}, form);
      load(); paintBlocks(); paintFoot(); paintAtt();
      if (incoming) { var files = incoming; incoming = null; addFiles(files); }
      else if (!found && e.type === 'note') titleIn.focus();
    }).catch(fail);
  }

  /* -------- archive */
  function outcome(out, res, labels, key, after) {
    var file = null; try { file = new File([res.blob], res.name, {type: 'application/zip'}); } catch (e) { file = null; }
    var url = URL.createObjectURL(res.blob);
    function done() { mark(res.ids, res.at, key).then(after).catch(fail); }
    out.appendChild(h('p', {class: 'ok', text: labels.ready + ' · ' + (labels.next ? plural(res.count, t('nNotes')) : res.count) + ' · ' + fmtSize(res.blob.size)}));
    out.appendChild(h('p', {class: 'fileline', text: res.name}));
    var canShare = false; try { canShare = !!(file && navigator.canShare && navigator.canShare({files: [file]})); } catch (e) { canShare = false; }
    if (canShare) {
      out.appendChild(h('button', {class: 'btn', type: 'button', onclick: function () {
        navigator.share({files: [file], title: res.name}).then(done).catch(function () { /* partage annulé */ });
      }}, labels.share));
    }
    out.appendChild(h('a', {class: 'btn' + (canShare ? ' sec' : ''), href: url, download: res.name, onclick: done}, labels.download));
    if (labels.next) out.appendChild(h('section', {class: 'card next'}, h('h2', null, t('nextT')),
      h('ol', {class: 'steps'}, h('li', null, canShare ? t(isIOS() ? 'nextIos' : 'nextAndroid') : t('nextDl')), h('li', null, t('nextPc')))));
    return url;
  }
  function archiveView() {
    allItems().then(function (items) {
      var folders = [], seen = {};
      items.forEach(function (e) { if (e.folder && !seen[e.folder]) { seen[e.folder] = 1; folders.push(e.folder); } });
      var out = h('div', {class: 'btns', 'aria-live': 'polite'}), lastUrl = null;
      var hasNew = items.some(function (e) { return !e.archived_at; }), hasOld = items.some(function (e) { return e.archived_at; });
      var first = items.length ? localDay(items[items.length - 1].created_at) : '', last = items.length ? localDay(items[0].created_at) : '';
      var fromIn = h('input', {type: 'date', name: 'from', value: first}), toIn = h('input', {type: 'date', name: 'to', value: last});
      var period = h('div', {class: 'two', hidden: true}, field(t('from'), fromIn), field(t('to'), toIn));
      var est = h('p', {class: 'note'});
      var buildBtn = h('button', {class: 'btn', type: 'submit', disabled: !items.length}, t('build'));
      var scopeBox = h('div', {class: 'choices', role: 'radiogroup', 'aria-label': t('scope')}, [['all', t('scAll')], ['new', t('scNew')], ['period', t('scPeriod')]].map(function (o) {
        return h('label', {class: 'choice'}, h('input', {type: 'radio', name: 'scope', value: o[0], checked: o[0] === (hasNew && hasOld ? 'new' : 'all')}), h('span', null, o[1]));
      }));
      var folderSel = folders.length ? field(t('whichFolder'), h('select', {name: 'folder'}, h('option', {value: '*'}, t('anyFolder')), folders.map(function (f) { return h('option', {value: f}, f); }))) : null;
      var form = h('form', {novalidate: true},
        h('h1', {class: 'h1', text: t('archT')}), h('p', {class: 'lead', text: t('archLead')}),
        h('div', {class: 'lab'}, h('span', {class: 'fl', text: t('scope')}), scopeBox), period, folderSel, est, buildBtn, out);
      function options() { return {scope: val(form, 'scope') || 'all', from: fromIn.value, to: toIn.value, folder: form.elements.folder ? form.elements.folder.value : '*'}; }
      function recount() {
        var o = options(); period.hidden = o.scope !== 'period';
        var chosen = pickForArchive(items, o);
        est.textContent = items.length ? plural(chosen.length, t('nNotes')) + ' · ' + t('estimate').toLowerCase() + ' ' + fmtSize(sizeOf(chosen)) : t('archEmpty');
      }
      form.addEventListener('change', function () { out.textContent = ''; recount(); });
      form.addEventListener('submit', function (ev) {
        ev.preventDefault(); if (buildBtn.disabled) return;
        buildBtn.disabled = true; buildBtn.textContent = t('building') + '…'; out.textContent = ''; working = true;
        buildArchive(options(), function (i, n) { buildBtn.textContent = t('building') + ' ' + i + ' / ' + n; }).then(function (res) {
          buildBtn.disabled = false; buildBtn.textContent = t('build');
          if (!res) { working = false; out.appendChild(h('p', {class: 'note', text: t('nothing')})); return; }
          if (lastUrl) URL.revokeObjectURL(lastUrl);
          lastUrl = outcome(out, res, {ready: t('ready'), share: t('share'), download: t('download'), next: true}, 'archived_at', function () {
            return allItems().then(function (xs) { items = xs; purge.hidden = !xs.some(function (e) { return e.archived_at; }); });
          });
          if (res.blob.size > MAIL_LIMIT) out.appendChild(h('p', {class: 'note warn', text: t('heavy')}));
        }).catch(function (e) { working = false; buildBtn.disabled = false; buildBtn.textContent = t('build'); out.appendChild(h('p', {class: 'note warn', role: 'alert', text: t('archFail')})); if (window.console) console.error(e); });
      });
      var purge = h('button', {class: 'btn danger', type: 'button', hidden: !hasOld, onclick: function () {
        if (!window.confirm(t('purgeQ'))) return;
        allItems().then(function (xs) { return Promise.all(xs.filter(function (e) { return e.archived_at; }).map(delEntry)); })
          .then(function () { toast(t('purged')); route(); }).catch(fail);
      }}, t('purge'));
      shell({tab: 'archive'}, [form,
        h('a', {class: 'link', href: '#/recuperer', text: t('howGet') + ' ›'}),
        purge,
        h('a', {class: 'link quiet', href: '#/paquet', text: t('toPlatform') + ' ›'})]);
      recount();
    }).catch(fail);
  }
  function packageView() {
    allItems().then(function (items) {
      var pending = items.filter(function (e) { return !e.exported_at; }).length;
      var out = h('div', {class: 'btns', 'aria-live': 'polite'}), lastUrl = null;
      var buildBtn = h('button', {class: 'btn', type: 'submit', disabled: !items.length}, t('pkgBuild'));
      var optNew = h('option', {value: 'new'}, t('pkgNew') + ' (' + pending + ')'), optAll = h('option', {value: 'all'}, t('pkgAll') + ' (' + items.length + ')');
      var s = study();
      var form = h('form', {novalidate: true},
        h('h1', {class: 'h1', text: t('pkgT')}), h('p', {class: 'lead', text: t('pkgLead')}),
        field(t('pkgWhat'), h('select', {name: 'scope'}, optNew, optAll)),
        field(t('studyCode'), h('input', {type: 'text', name: 'code', value: s.code, placeholder: t('studyCodePh'), autocapitalize: 'characters', autocomplete: 'off'})),
        buildBtn, out);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault(); if (buildBtn.disabled) return;
        setLS('ct-study-code', val(form, 'code'));
        buildBtn.disabled = true; buildBtn.textContent = t('building') + '…'; out.textContent = ''; working = true;
        buildPackage(val(form, 'scope') !== 'all').then(function (res) {
          buildBtn.disabled = false; buildBtn.textContent = t('pkgBuild');
          if (!res) { working = false; out.appendChild(h('p', {class: 'note', text: t('nothing')})); return; }
          if (lastUrl) URL.revokeObjectURL(lastUrl);
          lastUrl = outcome(out, res, {ready: t('pkgReady'), share: t('pkgShare'), download: t('pkgDownload')}, 'exported_at', function () {
            return allItems().then(function (xs) {
              optNew.textContent = t('pkgNew') + ' (' + xs.filter(function (e) { return !e.exported_at; }).length + ')'; optAll.textContent = t('pkgAll') + ' (' + xs.length + ')';
            });
          });
          if (res.skipped) out.appendChild(h('p', {class: 'note', text: t('pkgSkipped')}));
        }).catch(function (e) { working = false; buildBtn.disabled = false; buildBtn.textContent = t('pkgBuild'); out.appendChild(h('p', {class: 'note warn', role: 'alert', text: t('archFail')})); if (window.console) console.error(e); });
      });
      shell({back: '#/archive', backLabel: t('tabArchive')}, [form]);
    }).catch(fail);
  }

  /* -------- textes : récupérer l'archive, pourquoi */
  function steps(title, list, ordered) {
    return h('section', {class: 'card'}, h('h2', null, title), h(ordered ? 'ol' : 'ul', {class: 'steps'}, list.map(function (s) { return h('li', null, s); })));
  }
  function getView() {
    var ios = steps(t('getIos'), t('getIosSteps'), true), android = steps(t('getAndroid'), t('getAndroidSteps'), true);
    shell({back: '#/archive', backLabel: t('tabArchive')}, [
      h('h1', {class: 'h1', text: t('getT')}), h('p', {class: 'lead', text: t('getLead')}),
      isIOS() ? [ios, android] : [android, ios],
      steps(t('getPc'), t('getPcSteps'), true), steps(t('getLimits'), t('getLimitsList'), false),
      h('a', {class: 'btn', href: '#/archive', text: t('archT')})]);
  }
  function whyView() {
    shell({tab: 'why'}, [
      h('h1', {class: 'h1', text: t('whyT')}), h('p', {class: 'lead', text: t('whyLead')}),
      h('ol', {class: 'why'}, t('why').map(function (w, i) { return h('li', null, h('span', {class: 'no', text: pad2(i + 1)}), h('h2', null, w[0]), h('p', null, w[1])); })),
      steps(t('oneT'), t('one'), false),
      steps(t('handyT'), t('handy'), false),
      h('section', {class: 'card dark'}, h('h2', null, t('whyCorpusT')), h('p', null, t('whyCorpus')),
        h('a', {class: 'btn light', href: SITE[lang] || SITE.fr, target: '_blank', rel: 'noopener', text: t('whyCorpusLink')})),
      steps(t('careT'), t('care'), false),
      h('a', {class: 'link', href: '#/recuperer', text: t('howGet') + ' ›'})]);
  }

  /* -------- réglages */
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
      h('h1', {class: 'h1', text: t('setT')}),
      field(t('lang'), h('select', {name: 'lang'}, [['fr', 'Français'], ['en', 'English'], ['ru', 'Русский']].map(function (o) {
        return h('option', {value: o[0], selected: o[0] === lang}, o[1]);
      }))),
      h('div', {class: 'lab'}, h('span', {class: 'fl', text: t('theme')}), seg('theme', [['auto', t('thAuto')], ['light', t('thLight')], ['dark', t('thDark')]], getLS('ct-theme', 'auto'), t('theme'))),
      h('details', {class: 'more'}, h('summary', null, t('advanced')), h('div', {class: 'more-body'},
        field(t('studyCode'), h('input', {type: 'text', name: 'code', value: s.code, placeholder: t('studyCodePh'), autocapitalize: 'characters', autocomplete: 'off'})),
        field(t('device'), h('input', {type: 'text', name: 'device', value: getLS('ct-device', ''), placeholder: t('devicePh'), autocomplete: 'off'})))));
    function apply() {
      setLS('ct-study-code', val(form, 'code')); setLS('ct-device', val(form, 'device'));
      setLS('ct-theme', val(form, 'theme') || 'auto'); applyTheme();
      var next = val(form, 'lang') || lang;
      if (next !== lang) { lang = next; setLS('ct-lang', lang); settingsView(); }
    }
    form.addEventListener('change', apply);
    form.addEventListener('submit', function (ev) { ev.preventDefault(); apply(); });
    shell({back: '#/'}, [form,
      h('section', {class: 'card'}, h('h2', null, t('storage')), storageLine),
      standalone() ? h('p', {class: 'note ok', text: t('installed')}) : installCard(),
      h('button', {class: 'btn danger', type: 'button', onclick: function () {
        if (!window.confirm(t('wipeQ'))) return;
        wipeAll().then(function () { lsKeys(UNSAVED).concat(lsKeys(UNSAVED_PIC)).forEach(delLS); delLS('ct-draft'); delLS('ct-links'); delLS('ct-last-link'); delLS('ct-folder'); delLS('ct-view'); delLS('ct-remind-later'); toast(t('wiped')); location.hash = '#/'; }).catch(fail);
      }}, t('wipe')),
      h('a', {class: 'link', href: GUIDE[lang] || GUIDE.fr, text: t('guide')}),
      h('p', {class: 'foot', text: 'Corpus terrain · ' + VERSION})]);
  }

  /* ------------------------------------------------------------------ navigation */
  function render() {
    var p = (location.hash || '#/').slice(1);
    if (p.indexOf('/new/') === 0) editor(null, p.slice(5));
    else if (p === '/note') editor(null, 'note');
    else if (p.indexOf('/e/') === 0) editor(p.slice(3));
    else if (p.indexOf('/element/') === 0) editor(p.slice(9));
    else if (p === '/archive') archiveView();
    else if (p === '/paquet') packageView();
    else if (p === '/recuperer') getView();
    else if (p === '/pourquoi') whyView();
    else if (p === '/reglages') settingsView();
    else home();
  }
  /* Une note ouverte depuis le carnet le note dans son pas d'historique : « Terminé », la flèche et la suppression reviennent
     alors d'un pas en arrière, et le « retour » du téléphone, une fois dans la liste, ne rouvre pas la note qu'on vient de fermer.
     Note ouverte par son adresse (ou page rechargée sans ce repère) : la liste prend la place de la note. */
  var lastPath = null;
  function stateNow() { try { return history.state; } catch (e) { return null; } }
  var leaving = false;
  function toList() {
    /* Double appui sur « Terminé » : un seul pas en arrière, sinon le second ferait quitter le carnet. */
    if (leaving) return;
    leaving = true; setTimeout(function () { leaving = false; }, 1500);
    var st = stateNow();
    if (st && st.fromHome && history.length > 1) { try { history.back(); return; } catch (e) { /* on passe par l'adresse */ } }
    location.replace('#/');
  }
  function route() {
    /* picking aussi : un vieux Safari ne dit pas que la galerie a été refermée sans choix (pas d'évènement cancel),
       et la mise à jour attendrait pour toujours. Changer d'écran prouve que la galerie n'est plus ouverte. */
    working = false; picking = false; setTimeout(applyUpdate, 0);
    /* Un dessin ou un schéma ouvert au moment de changer d'écran : la feuille se ferme, donc il s'enregistre. */
    if (sheet && sheetBye) closeSheet(true);
    dropUndos();      /* « Annuler » ne vaut que sur l'écran où il est né */
    var before = leave; leave = null;
    (before ? before().catch(function (e) { if (window.console) console.error(e); }) : Promise.resolve()).then(function () {
      var p = location.hash || '#/'; if (p === '#') p = '#/';
      if (lastPath === '#/' && /^#\/(new\/|e\/|element\/|note$)/.test(p) && !(stateNow() || {}).fromHome) {
        try { history.replaceState({fromHome: 1}, ''); } catch (e) { /* sans importance */ }
      }
      lastPath = p; leaving = false;
      render();
    });
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', function () { if (sheet && !sheetStep()) closeSheet(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden') return;
    /* Dessin ou schéma en cours : la feuille se ferme, donc il s'enregistre, au cas où le téléphone fermerait l'application. */
    hideNow();
    if (sheet && sheetBye) closeSheet();
    applyUpdate();
  });
  /* La page s'en va (arrière-plan, rechargement, fermeture) : l'écriture part tout de suite, et une copie de secours du texte,
     du dessin ou du schéma en cours va dans localStorage (reprise au lancement suivant : adoptUnsaved). */
  function hideNow() {
    if (sheetSave) { try { sheetSave(); } catch (e) { /* la copie de secours est facultative */ } }
    if (flushNow) flushNow(true);
  }
  window.addEventListener('beforeunload', hideNow);
  /* Le curseur quitte un champ : s'il n'entre pas dans un autre, la mise à jour en attente peut passer. */
  document.addEventListener('focusout', function () { if (updateState === 'waiting') setTimeout(applyUpdate, 120); });
  document.addEventListener('click', function (ev) { if (ev.target && ev.target.type === 'file') picking = true; }, true);
  ['change', 'cancel'].forEach(function (name) {
    document.addEventListener(name, function (ev) { if (ev.target && ev.target.type === 'file') { picking = false; setTimeout(applyUpdate, 120); } }, true);
  });
  window.addEventListener('pagehide', hideNow);
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredInstall = e; delLS('ct-installed');
    if (sheet && sheet.querySelector('.isteps, .qr')) installSheet();
    refreshHome();
  });
  window.addEventListener('appinstalled', function () {
    deferredInstall = null; setLS('ct-installed', '1'); closeSheet(); toast(t('installedToast')); refreshHome();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sheet) closeSheet(); else sheetTab(ev); });
  /* Clavier : on mesure ce qu'il cache, pour que les messages restent visibles et que le champ en cours ne passe pas dessous. */
  /* iPhone : le clavier ne raccourcit pas la page, il la fait glisser (offsetTop). --kb dit ce qui est caché en bas ;
     --vv-top et --vv-h disent où est la partie réellement visible : les feuilles s'y tiennent tant que le clavier est ouvert. */
  function keyboard() {
    var vv = window.visualViewport, root = document.documentElement; if (!vv) return;
    var top = Math.max(0, Math.round(vv.offsetTop || 0)), tall = Math.max(0, Math.round(vv.height));
    var kb = Math.max(0, Math.round(window.innerHeight - vv.height - top)); if (kb < 80) kb = 0;
    /* Clavier ouvert : la partie visible est nettement plus courte que la fenêtre (un zoom des doigts ne compte pas). */
    var open = window.innerHeight - vv.height * (vv.scale || 1) >= 80;
    document.body.style.setProperty('--kb', kb + 'px');
    root.style.setProperty('--vv-top', (open ? top : 0) + 'px'); root.style.setProperty('--vv-h', tall + 'px');
    root.classList.toggle('kb-open', open);
  }
  /* end : on écrit à la fin d'un long texte, c'est le bas du champ qui doit rester au-dessus du clavier. */
  function reveal(el, end) {
    var vv = window.visualViewport; if (!vv || !el.getBoundingClientRect) return;
    var r = el.getBoundingClientRect(), limit = vv.offsetTop + vv.height - 20, by = r.bottom - limit;
    if (by > 0) window.scrollBy(0, end ? by : Math.min(by, r.top - vv.offsetTop - 70));
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', keyboard); window.visualViewport.addEventListener('scroll', keyboard); }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    /* Une nouvelle version prend la main : on recharge une fois, mais jamais sous les doigts (voir applyUpdate). */
    var hadWorker = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadWorker || updateState) return;
      updateState = 'waiting';
      if (!applyUpdate()) toast(t('updated'));
    });
    navigator.serviceWorker.register(QA ? 'sw.js?channel=qa' : 'sw.js').catch(function () { /* hors ligne indisponible : l'application marche quand même */ });
  }
  /* moncorpus.fr/terrain/?installer=1 : le bouton « Installer » du site ouvre tout de suite la feuille d'installation. */
  /* Page rechargée feuille ouverte : le pas d'historique de la feuille n'a plus de feuille. */
  if (sheetStep()) { try { history.replaceState(null, '', location.href); } catch (e) { /* sans importance */ } }
  var wantInstall = /[?&]installer=1(&|$)/.test(location.search);
  if (wantInstall) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* adresse inchangée */ } }
  /* Brouillon de la version 0.1.x : il devient une note, pour que rien ne se perde à la mise à jour. */
  function adoptDraft() {
    var d = null; try { d = JSON.parse(getLS('ct-draft', 'null')); } catch (e) { d = null; }
    delLS('ct-draft');
    if (!d || !d.text || !String(d.text).trim()) return Promise.resolve();
    var e = blank('note'); e.text = String(d.text); e.place = d.place || ''; e.link = d.link || ''; e.kind = d.kind || 'observation';
    e.folder = getLS('ct-study-title', '') || e.folder;
    return putItem(e).catch(function () {});
  }
  if (!getLS('ct-folder', '') && getLS('ct-study-title', '')) setLS('ct-folder', getLS('ct-study-title', ''));
  adoptDraft().then(adoptUnsaved).then(sweep).then(route).then(function () { if (wantInstall) installSheet(); });
})();
