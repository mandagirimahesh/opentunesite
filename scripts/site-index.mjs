import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve('site');
const origin='https://playmorefree.netlify.app';
const languages=['en','es','pt-br','hi','id'];
const names=['English','Español','Português','हिन्दी','Indonesia'];
const action=['Open audio editor','Abrir editor','Abrir editor','एडिटर खोलें','Buka editor'];
const more=['Related tools','Otras herramientas','Outras ferramentas','अन्य साधन','Alat lainnya'];
const tools=[
['ringtone','ring','Ringtone maker|Creador de tonos|Criador de toques|रिंगटोन बनाएं|Pembuat nada dering',
'Choose a recording you own. Seek to a clear opening and set a 30-second ringtone. Preview the ending before saving your MP3.|Elige una grabación propia. Busca un inicio claro y marca un tono de 30 segundos. Escucha el final antes de guardar el MP3.|Escolha uma gravação sua. Procure um início claro e defina um toque de 30 segundos. Confira o fim antes de salvar o MP3.|अपनी रिकॉर्डिंग चुनें। शुरुआत तय करें और 30 सेकंड की रिंगटोन सेट करें। MP3 सहेजने से पहले अंत सुनें।|Pilih rekaman sendiri. Cari awal yang jelas dan atur nada dering 30 detik. Dengarkan bagian akhir sebelum menyimpan MP3.',
'Near the end of a recording the clip may be shorter. Adjust the start and end fields to remove a breath or a long pause.|Cerca del final, el recorte puede durar menos. Ajusta el inicio y el fin para quitar pausas.|Perto do fim o trecho pode ficar mais curto. Ajuste o início e o fim para cortar pausas.|अंत के पास क्लिप छोटी हो सकती है। विराम हटाने के लिए शुरुआत और अंत बदलें।|Di ujung rekaman durasi bisa lebih pendek. Ubah waktu mulai dan selesai untuk membuang jeda.'],
['merge','merge','Audio merger|Unir audios|Juntar áudios|ऑडियो जोड़ें|Gabungkan audio',
'Add up to 12 files and drag them into order. Merge uses each complete recording, including the pauses between takes.|Añade hasta 12 archivos y arrástralos en orden. La unión incluye cada grabación completa con sus pausas.|Adicione até 12 arquivos e arraste para ordenar. A união inclui cada gravação inteira com suas pausas.|12 तक फ़ाइलें जोड़ें और क्रम में लगाएँ। पूरी रिकॉर्डिंग और उसके विराम जुड़ते हैं।|Tambahkan hingga 12 berkas lalu seret untuk mengurutkan. Semua rekaman termasuk jeda ikut digabung.',
'Keep the total under three minutes and 50 MB. Choose stereo WAV to retain both channels, then listen across each join.|Usa menos de tres minutos y 50 MB en total. Elige WAV estéreo para conservar los canales y revisa cada unión.|Use menos de três minutos e 50 MB no total. Escolha WAV estéreo e ouça cada transição.|कुल अवधि तीन मिनट और आकार 50 MB से कम रखें। स्टीरियो WAV चुनें और जोड़ सुनें।|Batasi total di bawah tiga menit dan 50 MB. Pilih WAV stereo lalu periksa setiap sambungan.'],
['tempo','tempo','BPM detector|Detector de tempo|Detector de BPM|ताल की गति|Deteksi BPM',
'Estimate the tempo of a local file by comparing repeated changes in volume. Choose a recording with at least four seconds of steady rhythm.|Calcula el tempo comparando cambios de volumen. Elige una grabación con al menos cuatro segundos de ritmo estable.|Estime o andamento comparando mudanças de volume. Escolha pelo menos quatro segundos de ritmo regular.|आवाज़ के बदलाव से ताल की गति जानें। कम से कम चार सेकंड की नियमित ताल चुनें।|Perkirakan tempo dari perubahan volume berulang. Pilih rekaman dengan irama stabil minimal empat detik.',
'Results span 60 to 200 BPM. A quiet intro or a strong offbeat can halve or double the estimate. Compare with the tap calculator.|El intervalo es de 60 a 200 BPM. Un contratiempo puede duplicar la cifra. Comprueba el ritmo con la calculadora manual.|O intervalo vai de 60 a 200 BPM. Uma síncope pode dobrar o valor. Confira com a calculadora manual.|सीमा 60 से 200 BPM है। अनुमान दोगुना या आधा हो सकता है। टैप कैलकुलेटर से जाँचें।|Rentang 60 hingga 200 BPM. Ketukan lemah bisa menggandakan hasil. Bandingkan dengan kalkulator ketuk.'],
['pitch','shift','Pitch and speed changer|Cambiar tono y velocidad|Mudar tom e velocidade|सुर और गति बदलें|Ubah nada dan kecepatan',
'Change pitch in semitones without changing the intended speed. Leave speed at 1 and set pitch to +2 to move up a whole tone.|Cambia el tono por semitonos. Deja la velocidad en 1 y usa +2 para subir un tono entero.|Altere a altura em semitons. Mantenha a velocidade em 1 e use +2 para subir um tom inteiro.|सुर को सेमीटोन में बदलें। गति 1 रखकर सुर को +2 करने पर एक पूरा स्वर ऊपर जाएगा।|Ubah nada dalam semiton. Biarkan kecepatan 1 dan pilih +2 untuk naik satu nada penuh.',
'For slower speech try 0.85 speed and zero pitch shift. Export a short section to check consonants before processing the full take.|Para voz lenta prueba 0,85 y tono cero. Exporta una sección y escucha las consonantes.|Para fala lenta teste 0,85 e tom zero. Exporte um trecho e confira as consoantes.|धीमी बातचीत के लिए गति 0.85 और सुर 0 रखें। पहले छोटा भाग सहेजकर सुनें।|Untuk percakapan lambat coba 0,85 dan nada nol. Ekspor bagian pendek lalu periksa konsonan.'],
['gain','boost','Volume booster|Aumentar volumen|Aumentar volume|आवाज़ बढ़ाएँ|Penguat volume',
'Raise the gain of a quiet recording with a peak limiter. Start at +3 dB and compare the exported result at low listening volume.|Sube la ganancia con un limitador de picos. Empieza con +3 dB y compara el resultado a volumen bajo.|Aumente o ganho com limitador de picos. Comece com +3 dB e compare em volume baixo.|पीक लिमिटर के साथ आवाज़ बढ़ाएँ। +3 dB से शुरू करें और धीमी आवाज़ में परिणाम सुनें।|Naikkan gain dengan pembatas puncak. Mulai dari +3 dB lalu bandingkan dengan volume rendah.',
'Large boosts also lift room noise. If loud syllables sound flattened, reduce gain and export again from the original.|También aumenta el ruido de fondo. Si las sílabas fuertes pierden claridad, baja la ganancia y usa el original.|O ruído também aumenta. Se as sílabas fortes perderem clareza, reduza o ganho e use o original.|शोर भी बढ़ता है। शब्द अस्पष्ट लगें तो मूल रिकॉर्डिंग का गेन कम करके फिर सहेजें।|Derau juga meningkat. Jika suara keras menjadi datar, kurangi gain dan gunakan berkas asli.'],
['silence','silence','Trim quiet edges|Recortar silencios|Cortar silêncio|खामोशी हटाएँ|Pangkas bagian hening',
'Remove quiet audio at the start and end of a take. The filter looks for a signal above −45 dB and preserves pauses in the middle.|Quita el silencio inicial y final. El filtro busca una señal por encima de −45 dB y conserva las pausas internas.|Remova silêncio no início e no fim. O filtro detecta sinal acima de −45 dB e mantém pausas internas.|शुरू और अंत का सन्नाटा हटाएँ। फ़िल्टर −45 dB से ऊपर संकेत खोजता है और बीच के विराम रखता है।|Buang bagian hening di awal dan akhir. Filter mendeteksi sinyal di atas −45 dB dan menjaga jeda di tengah.',
'Check soft first words and fading notes after export. Use manual start and end points if the automatic cut removes too much.|Revisa palabras suaves y notas finales. Ajusta los límites a mano si se corta demasiado.|Confira palavras suaves e notas finais. Ajuste os limites à mão se o corte for excessivo.|धीमे शब्द और अंतिम सुर जाँचें। ज़्यादा कट जाए तो समय खुद चुनें।|Periksa kata pelan dan nada akhir. Atur batas manual jika terlalu banyak yang terpotong.']
];
const url=(slug,i)=>'/tools/'+(i?languages[i]+'/':'')+slug+'/';
for (const [i,lang] of languages.entries()) {
  const base='/tools/'+(i?lang+'/':'');
  const hub=root+base+'index.html';
  const cards=[];
  for (const [slug,id,...copy] of tools) {
    const [title,description,tip]=copy.map(s=>s.split('|')[i]);
    const path=url(slug,i);
    const link='/tools/player/?tool='+id;
    cards.push('<a class="tile" href="'+path+'">'+title+' →</a>');
    const crumbs=[base,path].map((p,j)=>({'@type':'ListItem',position:j+1,name:j?title:more[i],item:origin+p}));
    const html=`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | PlayMoreFree</title><meta name="description" content="${description}">
<link rel="canonical" href="${origin+path}">
${languages.map((l,j)=>'<link rel="alternate" hreflang="'+l+'" href="'+origin+url(slug,j)+'">').join('\n')}
<link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/tools/tools.css">
<script type="module" src="/tools/common.js"></script>
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs})}</script>
</head><body class="studio"><header><a href="/">PlayMoreFree</a><a href="${base}">${more[i]}</a></header>
<main><h1>${title}</h1><p>${description}</p><div class="deck"><p>${tip}</p><a href="${link}">${action[i]} →</a></div>
<nav class="line">${languages.map((l,j)=>'<a lang="'+l+'" href="'+url(slug,j)+'">'+names[j]+'</a>').join(' · ')}</nav>
<h2>${more[i]}</h2><div class="grid">${tools.filter(t=>t[0]!==slug).map(t=>'<a class="tile" href="'+url(t[0],i)+'">'+t[2].split('|')[i]+'</a>').join('')}</div></main></body></html>\n`;
    await mkdir(root+path,{recursive:true});
    await writeFile(root+path+'index.html',html);
  }
  const html=(await readFile(hub,'utf8')).replace(/<!-- related -->[\s\S]*?<!-- end related -->\s*/,'');
  await writeFile(hub,html.replace('</main>','<!-- related --><h2>'+more[i]+'</h2><div class="grid">'+cards.join('\n')+'</div><!-- end related -->\n</main>'));
}
const urls=new Set(['/','/player/']);
for (const file of await readdir(root,{recursive:true})) {
  const f=file.replaceAll('\\','/');
  if (!f.endsWith('/index.html') || f.startsWith('player/')) continue;
  const path='/'+f.slice(0,-10);
  const html=await readFile(resolve(root,file),'utf8');
  if (html.includes('rel="canonical" href="'+origin+path+'"') && !html.includes('noindex')) urls.add(path);
}
await writeFile(root+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...urls].sort().map(path=>'  <url><loc>'+origin+path+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log(urls.size+' sitemap URLs');
