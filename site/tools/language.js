// Translate only static editorial text. Never send content to a remote service
// or process filenames, lyrics, song metadata, account data or advertisements.
const labels = {
  es:'Añadir audio|Anterior|Siguiente|Guardar lista|Vaciar lista|Ecualizador y visualizador|Restablecer|Recortar y convertir|Vista previa|Letras y editor LRC|Marcar línea|Guardar LRC|Compartir|Herramientas|Guías|Privacidad',
  hi:'ऑडियो जोड़ें|पिछला|अगला|प्लेलिस्ट सहेजें|सूची खाली करें|इक्वलाइज़र और विज़ुअलाइज़र|रीसेट करें|ऑडियो काटें और बदलें|सुनकर देखें|गीत के बोल और LRC संपादक|समय लगाएँ|LRC सहेजें|साझा करें|साधन|गाइड|गोपनीयता',
  'pt-br':'Adicionar áudio|Anterior|Próxima|Salvar lista|Limpar fila|Equalizador e visualizador|Redefinir|Cortar e converter|Ouvir trecho|Letras e editor LRC|Marcar linha|Salvar LRC|Compartilhar|Ferramentas|Guias|Privacidade',
  id:'Tambah audio|Sebelumnya|Berikutnya|Simpan daftar|Kosongkan antrean|Ekualiser dan visualisasi|Atur ulang|Potong dan konversi|Pratinjau|Lirik dan editor LRC|Tandai baris|Simpan LRC|Bagikan|Alat|Panduan|Privasi'
};
const keys = 'Add audio|Previous|Next|Save playlist|Clear queue|Equalizer & visualizer|Reset mix|Trim & convert audio|Preview range|Synced lyrics & LRC editor|Stamp line|Save LRC|Share page|Tools|Guides|Privacy'.split('|');
const menu = document.createElement('select');
menu.setAttribute('aria-label','Translate this page');
for (const [code,name] of Object.entries({en:'English',es:'Español',hi:'हिन्दी','pt-br':'Português',id:'Indonesia'}))
  menu.add(new Option(name,code));
const host = document.querySelector('[data-language]') || document.querySelector('footer');
const status = document.createElement('small');
status.setAttribute('role','status');
const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
const entries = [];
while (walker.nextNode()) {
  const node = walker.currentNode;
  const parent = node.parentElement;
  if (!node.textContent.trim() || !parent.closest('main,header,footer') ||
    parent.closest('script,style,svg,pre,code,input,textarea,output,option,canvas,noscript,[data-placement],ins,#queue,#title,#lyric,#export,#lines,#np,.lyrics,.release-chip,[data-latest-apk]')) continue;
  if (parent.closest('[aria-live],#rel-list,#ver-note,#ver-badge,#total,#tempo,#status,#exportStatus,[contenteditable],#share')) continue;
  entries.push([node,node.textContent]);
}
const controls = document.createElement('div');
controls.className = 'google-anno-skip';
const hint = document.createElement('small');
hint.textContent = ' Full text uses your browser’s on-device translator. ';
controls.append(menu,hint,status);
host.append(controls);
menu.onchange = async () => {
  const lang = menu.value;
  status.textContent = '';
  document.documentElement.lang = lang;
  const words = labels[lang]?.split('|');
  for (const [node,text] of entries) node.textContent = words?.[keys.indexOf(text.trim())] || text;
  if (!words) return;
  menu.disabled = true;
  let translator;
  try {
    const config = {sourceLanguage:'en',targetLanguage:lang};
    if (!window.Translator) throw Error();
    const state = await Translator.availability(config);
    if (state === 'unavailable') throw Error();
    if (state === 'downloadable' && !confirm('Download the language pack in your browser for on-device translation?')) throw Error();
    status.textContent = 'Translating…';
    translator = await Translator.create(config);
    for (const [node,text] of entries) {
      if (node.isConnected && node.textContent === text && /[a-z]{2}/i.test(text))
      {
        const translated = await translator.translate(text.trim());
        if (node.textContent === text) node.textContent = text.replace(text.trim(),() => translated);
      }
    }
    status.textContent = '';
  } catch {
    document.documentElement.lang = 'en';
    const link = document.createElement('a');
    link.href = '/tools/'+lang+'/';
    link.textContent = menu.selectedOptions[0].text+' · '+words[13];
    status.replaceChildren('Full translation needs an on-device language pack. ',link);
  } finally { translator?.destroy(); menu.disabled = false; }
};
