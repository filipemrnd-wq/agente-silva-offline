// silva-build: 12.0.0-r1
(function(root){'use strict';
const entries={
'EX-0001':{primary:'Peitoral maior',secondary:'Tríceps, deltoide anterior',kind:'bench'},
'EX-0043':{primary:'Latíssimo do dorso',secondary:'Bíceps, braquial',kind:'pulldown'},
'EX-0047':{primary:'Latíssimo do dorso e musculatura escapular',secondary:'Bíceps, deltoide posterior',kind:'row'},
'EX-0080':{primary:'Deltoide lateral',secondary:'Supraespinal, trapézio',kind:'raise'},
'EX-0111':{primary:'Bíceps braquial e braquial',secondary:'Braquiorradial',kind:'curl'},
'EX-0178':{primary:'Quadríceps',secondary:'Glúteo máximo, adutores',kind:'leg'}
};
const line=(p,color='#c7c7c7',width=8)=>'<polyline points="'+p+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>';
const head=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="10" fill="#c7c7c7"/>';
const frame=(kind,end)=>{let s='';const E='#ff9a52',M='#777';switch(kind){
case 'bench':s=line('20,87 125,87',M,5)+line('37,87 37,110 110,110 110,87',M,4)+head(35,72)+line('49,77 92,77 113,94 128,113')+line(end?'58,76 58,45 58,20':'58,76 78,58 58,46',E)+line(end?'40,20 76,20':'40,46 76,46','#eee',4);break;
case 'pulldown':s=line('20,12 20,112 125,112 125,12 20,12',M,3)+head(72,48)+line('72,62 72,90 98,90 98,112')+line('54,92 96,92',M,4)+line(end?'55,63 42,78 35,52':'55,63 44,35 32,25',E)+line(end?'89,63 102,78 109,52':'89,63 100,35 112,25',E)+line(end?'35,52 109,52':'32,25 112,25','#eee',4)+line(end?'72,12 72,52':'72,12 72,25',M,2);break;
case 'row':s=line('15,25 15,111 130,111',M,4)+line('86,92 112,92',M,5)+head(95,45)+line('94,59 94,88 58,94 40,108')+line(end?'94,65 112,76 87,78':'94,65 62,73 38,76',E)+line(end?'15,76 87,78':'15,76 38,76',M,2);break;
case 'raise':s=head(72,22)+line('72,36 72,74 55,112')+line('72,74 89,112')+line(end?'57,40 35,43 13,45':'57,40 49,63 47,83',E)+line(end?'87,40 109,43 131,45':'87,40 95,63 97,83',E)+line(end?'7,45 19,45':'40,83 54,83','#eee',5)+line(end?'125,45 137,45':'90,83 104,83','#eee',5);break;
case 'curl':s=line('20,110 125,110 125,65 55,65',M,4)+line('55,65 82,88',M,10)+head(46,32)+line('46,45 46,82 72,90 72,112')+line(end?'48,48 77,77 57,49':'48,48 77,77 107,99',E)+line(end?'50,49 64,49':'100,99 114,99','#eee',5);break;
case 'leg':s=line('22,110 130,110 130,20',M,3)+line('22,105 62,77 35,45',M,6)+head(28,43)+line('38,55 62,77')+line(end?'62,77 88,51 112,27':'62,77 60,43 91,57',E)+line(end?'102,17 126,37':'81,47 105,67','#eee',7)+line('48,15 134,101',M,3);break;
}return '<svg viewBox="0 0 144 124" role="img" aria-label="'+(end?'Posição final esquemática':'Posição inicial esquemática')+'">'+s+'</svg>'};
function diagram(id){const e=entries[id];if(!e)return null;return {primary:e.primary,secondary:e.secondary,start:frame(e.kind,false),end:frame(e.kind,true)}}
function parseDictation(raw,units){let s=String(raw||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/,/g,'.');const m=s.match(/^(\d+(?:\.\d+)?)\s*(kg por lado|quilos? (?:de |por )?cada lado|kg|quilos?|placas?)\s*[;:. ]*\s*(\d+)\s*(?:repeticoes?|rep\.?)(?:\.)?$/);if(!m)throw Error('Use uma série por vez: 50 kg 12 repetições');const unit=/lado/.test(m[2])?'kg por lado':/placa/.test(m[2])?'placas':'kg',load=Number(m[1]),reps=Number(m[3]);if(!units.includes(unit)||!Number.isFinite(load)||load<0||!Number.isSafeInteger(reps)||reps<1)throw Error('Carga, unidade ou repetições inválidas');return {load,reps,unit}}
const api={entries,diagram,parseDictation};if(typeof module!=='undefined')module.exports=api;else root.SilvaVisual=api})(globalThis);
