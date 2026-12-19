// Schematic details for actions too close together for the regional map.
function siegeSection(i){
  const rampart='<path fill="#c3a782" d="M175 82l8-38h9v6h8v-6h9v6h8v-6h9l8 38Z"/>'+
    '<path d="M183 58h44m-47 8h49m-51 8h53m-35-16v8m16 0v8m-19 0v8" stroke="#a78a63"/>';
  const ground='<path fill="#e2cfa7" d="M8 82H342V118H8" stroke="none"/><path d="M8 82H342"/>';
  const tent='<path fill="#eee1c5" d="M15 82l18-22 17 22ZM29 82l4-11 5 11"/><path d="M33 60V44l15 4-15 4" fill="#367190"/>';
  const stages={
    3:'<path d="M47 82Q79 66 105 39L130 39 156 82Z" fill="#cdad75"/>'+
      '<path d="M187 44V25M219 44V25M187 28l32 16m0-16-32 16M179 25Q199 21 203 11Q209 21 227 25Z" fill="#905242"/>'+
      '<path class="attack" d="M60 61L93 36"/><path class="counter" d="M246 61V21"/>'+
      '<text x="86" y="24">东魏筑土山</text><text x="292" y="30">西魏接楼</text>',
    4:'<path d="M34 82Q55 105 79 105H266V81" stroke="#816242" stroke-width="15"/>'+
      '<path d="M34 82Q55 105 79 105H266V81" stroke="#fff7e6" stroke-width="12"/>'+
      '<path class="attack" d="M72 105H203"/><path class="counter" d="M266 55V101H228"/>'+
      '<text x="103" y="69">东魏掘地道</text><text x="279" y="37">守军开长沟</text>',
    5:'<g fill="#c4a16f"><circle cx="76" cy="74" r="8"/><circle cx="115" cy="74" r="8"/>'+
      '<path d="M62 65h66v6H62Zm8 0V46h50v19M67 50h87v6H67Z"/></g>'+
      '<path d="M181 33h-26q20 22 3 43" stroke="#8c3827" stroke-width="4"/>'+
      '<path class="attack" d="M66 38H139"/><path class="counter" d="M203 27H166"/>'+
      '<text x="95" y="22">攻车冲撞</text><text x="274" y="31">悬幔卸力</text>',
    6:'<path d="M110 82l27-13 21 7 22-21 30 27Z" fill="#b7a182"/>'+
      '<path d="M208 82V42l4-7 4 7v40m6 0V42l4-7 4 7v40m6 0V42l4-7 4 7v40M204 54h44m-44 14h44" fill="#cd9e63"/>'+
      '<path d="M135 106q-14-7-5-19l5 9 9-15q15 13 4 25Z" fill="#c2562c"/>'+
      '<path class="attack" d="M57 99h58"/><path class="counter" d="M292 46l-35 13"/>'+
      '<text x="101" y="45">烧柱毁墙</text><text x="262" y="23">补立木栅</text>',
    7:'<path class="attack" d="M44 57Q140 -28 271 41"/><path class="counter" d="M271 55Q174 -3 62 70"/>'+
      '<path d="M149 15h27v16h-27Zm0 0 14 10 13-10" fill="#fff4d6"/>'+
      '<text x="60" y="21">悬赏劝降</text><text x="289" y="20">翻书射还</text>'
  };
  return ground+tent+(i===6?'':rampart)+stages[i];
}
function palacePlan(i){
  const layout='<path fill="#f5e7ca" d="M21 34H241V110H21Z"/><path d="M26 39H236V105H26Z"/>'+
    '<path fill="#e8d4aa" d="M249 42h84v63h-84Z"/><text x="291" y="80">东宫</text>'+
    '<ellipse cx="67" cy="76" rx="31" ry="18" fill="#b9d7d3" stroke="#739993"/><text x="67" y="81">海池</text>'+
    '<path d="M104 39V27h52v12M98 27l13-6h38l13 6Z" fill="#b9895e"/><text x="130" y="15">玄武门</text>'+
    '<path d="M124 74h66v25h-66Z" fill="#e6c393"/><text x="157" y="92">临湖殿</text>';
  const movements={
    1:'<text x="56" y="18">秦王设伏</text><path class="counter" d="M58 25Q69 40 109 44"/>'+
      '<path class="attack" d="M290 58Q212 46 176 62"/>',
    2:'<path class="attack" d="M282 48Q136 31 168 63Q184 71 238 68"/>'+
      '<path class="counter" d="M119 36Q113 56 147 61"/><text x="272" y="25">建成、元吉折返</text>',
    3:'<text x="253" y="15">宫府兵攻门</text><path class="attack" d="M303 53V24H171"/>'+
      '<path d="M103 33h54" stroke="#963828" stroke-width="5"/><text x="133" y="60">闭门</text>',
    4:'<path class="counter" d="M143 39Q132 71 105 73"/><text x="252" y="22">敬德入见李渊</text>'
  };
  return layout+movements[i];
}
function updateSketch(scene,i){
  const sketch=$('#field-sketch');
  const siege=scene.key==='yubi'&&i>=3&&i<=7;
  const palace=scene.key==='xuanwu'&&i>=1&&i<=4;
  if(!siege&&!palace){sketch.hidden=true;return}
  const name=siege?'玉壁攻守':'太极宫';
  const caption=name+'示意 · '+scene.labels[i];
  const arrow=(id,color)=>'<marker id="'+id+'-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L8 4 0 8Z" fill="'+color+'" stroke="none"/></marker>';
  sketch.querySelector('summary').textContent=caption;
  sketch.querySelector('div').innerHTML='<svg role="img" aria-label="'+scene.beats[i].title+'" viewBox="0 0 350 124">'+
    '<defs>'+arrow('attack','#296284')+arrow('counter','#963828')+'</defs>'+
    (siege?siegeSection(i):palacePlan(i))+'</svg>';
  if(sketch.hidden)sketch.open=innerHeight>=(narrow()?780:635);
  sketch.hidden=false;
}
