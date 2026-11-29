import {loadMarketFile,parseMarketCsv} from "./replay-data.js";
import {buildCandles,timeframeSeconds,updateCandle} from "./replay-candles.js";
import {ReplayClock} from "./replay-clock.js";
import {formatMarketTime,localDateTimeToUtc} from "./replay-time.js";
import {movingAverage,fractals,periodHighLow} from "./replay-indicators.js";
import {parseNews} from "./replay-news.js";
import {DrawingStore} from "./replay-drawings.js";
const $=id=>document.getElementById(id),el=$("chart");
const chart=LightweightCharts.createChart(el,{width:el.clientWidth,height:el.clientHeight,layout:{background:{color:"#0b111b"},textColor:"#a9b8ca"},grid:{vertLines:{color:"#1b2737"},horzLines:{color:"#1b2737"}},timeScale:{timeVisible:true,secondsVisible:true,tickMarkFormatter:(time)=>formatMarketTime(Number(time)*1000,$("timezone").value)},rightPriceScale:{borderColor:"#34445a"}});
const series=chart.addCandlestickSeries({upColor:"#26a69a",downColor:"#ef5350",borderVisible:false,wickUpColor:"#26a69a",wickDownColor:"#ef5350"});
let data=null,symbol="",tf="1m",rows=[],history=[],active=null,news=[],newsMarkers=[],userTimeMarkers=[],userDrawMarkers=[],levelSegments=[],drawMode="none",anchors=[],overlay=[],drawSeries=[],drawPriceLines=[];
const store=new DrawingStore(),clock=new ReplayClock(onRecord,onState);clock.setSpeed($("speed").value);
el.style.position="relative";
const markerCanvas=document.createElement("canvas");
markerCanvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5";
el.appendChild(markerCanvas);
function msg(t){$("message").textContent=t}
function dateInput(ms){const parts=new Intl.DateTimeFormat("en-GB",{timeZone:$("timezone").value,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(ms));const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute}
function fromInput(v){const [date,time]=v.split("T");return localDateTimeToUtc(date,time,$("timezone").value)}
function load(d){data=d;symbol=d.symbols[0];$("symbol").innerHTML="";d.symbols.forEach(s=>$("symbol").add(new Option(s,s)));$("symbol").value=symbol;$("sourceType").textContent=d.kind;$("rowCount").textContent=d.rows.length.toLocaleString();$("range").textContent=formatMarketTime(d.start)+" — "+formatMarketTime(d.end);$("startDate").value=dateInput(d.start);rebuild(d.start);$("status").textContent="Data loaded";msg(d.kind==="ohlc"?"OHLC bars are replayed at source resolution. Use true tick records for second charts.":"Individual tick data loaded; second-based replay is supported.")}
function rebuild(start){if(!data)return;clock.pause();rows=data.rows.filter(r=>r.symbol===symbol);if(data.kind==="ohlc"&&timeframeSeconds(tf)<(data.sourceSeconds||60)){msg("Source is "+data.sourceSeconds+" seconds. Smaller timeframes would fabricate prices.");tf=(data.sourceSeconds||60)>=60?(data.sourceSeconds/60)+"m":data.sourceSeconds+"s";$("timeframe").value=tf}history=buildCandles(rows.filter(r=>r.timestamp<start),tf,data.kind);active=null;const span=timeframeSeconds(tf),bucket=Math.floor(start/(span*1000))*span;if(history.length&&history[history.length-1].time===bucket){active=history.pop()}series.setData(history);if(active)series.update(active);$("candleCount").textContent=history.length+(active?1:0);clock.load(rows);clock.seek(start);indicators();newsDraw();renderDrawings()}
function onRecord(r){const previous=active,next=updateCandle(active,r,tf),newBar=Boolean(previous&&next.time!==previous.time);if(newBar)history.push(previous);active=next;series.update({time:active.time,open:active.open,high:active.high,low:active.low,close:active.close});$("candleCount").textContent=history.length+1;$("clock").textContent=formatMarketTime(r.timestamp,$("timezone").value);if(newBar)indicators()}
function onState(s){$("play").disabled=s.running||!data;$("pause").disabled=!s.running;$("progress").value=Math.round(s.progress*1000);if(s.running)$("status").textContent="Replay · "+s.speed+"×";else if(data&&s.index>=s.total)$("status").textContent="Replay complete"}
function dForIndicators(){return active?[...history,active]:history}
function clearOverlay(){overlay.forEach(x=>chart.removeSeries(x));overlay=[]}
function line(points,color,target=overlay){if(!points.length)return;const s=chart.addLineSeries({color,lineWidth:1,priceLineVisible:false,lastValueVisible:false});s.setData(points);target.push(s)}
function indicators(){clearOverlay();levelSegments=[];const d=dForIndicators();if($("showMA").checked)line(movingAverage(d,20,"EMA"),"#e8bd56");if($("showSMA").checked)line(movingAverage(d,50,"SMA"),"#58a6e7");if($("showDaily").checked)levels(d,86400,"#d6a44b");if($("showH4").checked)levels(d,14400,"#9a83d7");if($("showH1").checked)levels(d,3600,"#63a7d5");if($("showM30").checked)levels(d,1800,"#7fbf9a");if($("showM15").checked)levels(d,900,"#c28cbd");setChartMarkers()}
function levels(d,p,c){const g=periodHighLow(d,p);for(const item of g)levelSegments.push({time:item.time,end:item.time+p,high:item.high,low:item.low,color:c})}
function newsDraw(){newsMarkers=$("showNews").checked?news.map(n=>({time:Math.floor(n.time/1000),position:"aboveBar",color:n.impact==="high"?"#ef5350":n.impact==="medium"?"#e6bd61":"#58a6e7",shape:"circle",text:n.currency+" "+n.title.slice(0,16)})):[];setChartMarkers()}
function setChartMarkers(){let markers=[...newsMarkers,...userTimeMarkers,...userDrawMarkers];if($("showFractals").checked){const f=fractals(dForIndicators());markers.push(...f.highs.map(x=>({time:x.time,position:"aboveBar",color:"#ef7777",shape:"arrowDown",text:"F"})),...f.lows.map(x=>({time:x.time,position:"belowBar",color:"#63c59a",shape:"arrowUp",text:"F"})))}series.setMarkers(markers.sort((a,b)=>a.time-b.time));drawVerticalOverlays()}
function getSessionIntervals(){
 if(!data)return [];
 const configs=[
  {enabled:$("showLondonSession").checked,zone:"Europe/London",start:$("londonStart").value,end:$("londonEnd").value,color:"rgba(57,134,200,.10)",line:"#3986c8",label:"London"},
  {enabled:$("showNewYorkSession").checked,zone:"America/New_York",start:$("newYorkStart").value,end:$("newYorkEnd").value,color:"rgba(214,139,67,.10)",line:"#d68b43",label:"New York"}
 ];
 const intervals=[],first=new Date(data.start-86400000),last=new Date(data.end+86400000);
 for(const cfg of configs){if(!cfg.enabled)continue;for(let day=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),first.getUTCDate()));day<=last;day.setUTCDate(day.getUTCDate()+1)){const date=day.toISOString().slice(0,10),start=localDateTimeToUtc(date,cfg.start,cfg.zone),end=localDateTimeToUtc(date,cfg.end,cfg.zone);if(end>data.start&&start<data.end)intervals.push({...cfg,start,end})}}
 return intervals;
}
function drawVerticalOverlays(){
 if(!markerCanvas)return;
 const width=el.clientWidth,height=el.clientHeight,dpr=window.devicePixelRatio||1;
 markerCanvas.width=Math.round(width*dpr);markerCanvas.height=Math.round(height*dpr);
 const ctx=markerCanvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const plotHeight=Math.max(0,height-28),scale=chart.timeScale();
 for(const session of getSessionIntervals()){
  const x1=scale.timeToCoordinate(Math.floor(session.start/1000)),x2=scale.timeToCoordinate(Math.floor(session.end/1000));
  if(x1===null||x2===null)continue;
  ctx.fillStyle=session.color;ctx.fillRect(x1,0,x2-x1,plotHeight);
  ctx.strokeStyle=session.line;ctx.lineWidth=1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x1,0);ctx.lineTo(x1,plotHeight);ctx.moveTo(x2,0);ctx.lineTo(x2,plotHeight);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=session.line;ctx.font="11px Arial";ctx.fillText(session.label,x1+4,14);
 }
 for(const segment of levelSegments){
  const x1=scale.timeToCoordinate(segment.time),x2=scale.timeToCoordinate(segment.end);
  if(x1===null||x2===null)continue;
  const yHigh=series.priceToCoordinate(segment.high),yLow=series.priceToCoordinate(segment.low);
  ctx.strokeStyle=segment.color;ctx.lineWidth=1;ctx.setLineDash([]);
  if(yHigh!==null){ctx.beginPath();ctx.moveTo(x1,yHigh);ctx.lineTo(x2,yHigh);ctx.stroke()}
  if(yLow!==null){ctx.beginPath();ctx.moveTo(x1,yLow);ctx.lineTo(x2,yLow);ctx.stroke()}
 }
 const verticals=[...newsMarkers,...userTimeMarkers,...userDrawMarkers];
 for(const marker of verticals){const x=scale.timeToCoordinate(marker.time);if(x===null)continue;ctx.strokeStyle=marker.color||"#e5b84b";ctx.lineWidth=1;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,plotHeight);ctx.stroke();ctx.setLineDash([])}
}
function clearDrawingVisuals(){drawSeries.forEach(s=>chart.removeSeries(s));drawSeries=[];drawPriceLines.forEach(p=>series.removePriceLine(p));drawPriceLines=[];userDrawMarkers=[]}
function renderDrawings(){clearDrawingVisuals();for(const item of store.items){const color=item.style?.color||"#e5b84b";if(item.type==="hline"){drawPriceLines.push(series.createPriceLine({price:item.points[0].price,color,lineWidth:item.style?.width||2,title:"H"}))}else if(item.type==="vline"){userDrawMarkers.push({time:item.points[0].time,position:"aboveBar",color,shape:"square",text:"V"})}else if(item.type==="trend"){line(item.points.map(p=>({time:p.time,value:p.price})),color,drawSeries)}else if(item.type==="triangle"){const p=item.points;for(const pair of [[p[0],p[1]],[p[1],p[2]],[p[2],p[0]]])line(pair.map(q=>({time:q.time,value:q.price})),color,drawSeries)}else if(item.type==="rectangle"){const p=item.points,a=p[0],b=p[1],corners=[{time:a.time,price:a.price},{time:b.time,price:a.price},{time:b.time,price:b.price},{time:a.time,price:b.price},{time:a.time,price:a.price}];line(corners.map(q=>({time:q.time,value:q.price})),color,drawSeries)}else if(item.type==="fib"){const hi=Math.max(item.points[0].price,item.points[1].price),lo=Math.min(item.points[0].price,item.points[1].price);[0,.236,.382,.5,.618,.786,1].forEach(k=>line(item.points.map(p=>({time:p.time,value:hi-(hi-lo)*k})),color,drawSeries))}}setChartMarkers()}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderNews(){$("newsList").innerHTML=news.map(n=>'<div class="news-item"><b>'+esc(n.currency+" · "+n.title)+'</b> · '+esc(n.impact)+'<div class="muted">'+formatMarketTime(n.time,$("timezone").value)+' · Actual '+esc(n.actual)+' · Forecast '+esc(n.forecast)+'</div></div>').join("")||"No news imported.";newsDraw()}
function drawClick(p){if(drawMode==="none"||!p.time||!p.point)return;const price=series.coordinateToPrice(p.point.y);if(price===null)return;const a={time:Number(p.time),price};if(drawMode==="hline"||drawMode==="vline"){store.add(drawMode,[a]);renderDrawings();setDraw("none");return}anchors.push(a);const required=drawMode==="triangle"?3:2;if(anchors.length<required){msg("Select "+(required-anchors.length)+" more anchor point(s).");return}store.add(drawMode,anchors);renderDrawings();setDraw("none")}
function setDraw(m){drawMode=m;anchors=[];document.querySelectorAll("[data-draw]").forEach(b=>b.classList.toggle("active",b.dataset.draw===m));msg(m==="none"?"Cursor mode":"Click chart to place "+m)}
$("dataFile").onchange=async e=>{try{load(await loadMarketFile(e.target.files[0]))}catch(x){msg(x.message)}};
$("loadUrl").onclick=async()=>{try{const r=await fetch($("dataUrl").value);if(!r.ok)throw Error("HTTP "+r.status);load(parseMarketCsv(await r.text()))}catch(x){msg("CSV load failed: "+x.message)}};
$("symbol").onchange=()=>{symbol=$("symbol").value;rebuild(fromInput($("startDate").value))};
$("applyTf").onclick=()=>{try{tf=$("timeframe").value;timeframeSeconds(tf);rebuild(fromInput($("startDate").value))}catch(x){msg(x.message)}};
$("startReplay").onclick=()=>rebuild(fromInput($("startDate").value));$("play").onclick=()=>clock.play();$("pause").onclick=()=>clock.pause();$("speed").onchange=()=>clock.setSpeed($("speed").value);
$("progress").onchange=e=>{if(!data)return;const i=Math.floor(Number(e.target.value)/1000*rows.length);if(rows[i])rebuild(rows[i].timestamp)};
$("timezone").onchange=()=>{$("clock").textContent=formatMarketTime(clock.state().timestamp,$("timezone").value);if(data)$("startDate").value=dateInput(clock.state().timestamp);chart.applyOptions({timeScale:{tickMarkFormatter:(time)=>formatMarketTime(Number(time)*1000,$("timezone").value)}});renderNews()};
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab,.tabview").forEach(x=>x.classList.remove("active"));b.classList.add("active");$(b.dataset.tab).classList.add("active");chart.applyOptions({width:el.clientWidth,height:el.clientHeight})});
document.querySelectorAll("[data-draw]").forEach(b=>b.onclick=()=>setDraw(b.dataset.draw));chart.subscribeClick(drawClick);
$("clearDrawings").onclick=()=>{store.clear();renderDrawings();msg("All drawings cleared.")};
$("newsFile").onchange=async e=>{try{const f=e.target.files[0];news=parseNews(await f.text(),f.name);renderNews();msg("Imported "+news.length+" news events")}catch(x){msg(x.message)}};
$("showNews").onchange=newsDraw;["showFractals","showMA","showSMA","showDaily","showH4","showH1","showM30","showM15"].forEach(id=>$(id).onchange=indicators);
$("addMarker").onclick=()=>{
 if(!data){msg("Load market data first.");return}
 const zone=$("markerZone").value,clockTime=$("markerTime").value;
 const first=new Date(data.start-86400000),last=new Date(data.end+86400000);
 const markers=[];
 for(let day=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),first.getUTCDate()));day<=last;day.setUTCDate(day.getUTCDate()+1)){
  const date=day.toISOString().slice(0,10),stamp=localDateTimeToUtc(date,clockTime,zone);
  if(stamp>=data.start&&stamp<=data.end)markers.push({time:Math.floor(stamp/1000),position:"aboveBar",color:"#b18be0",shape:"square",text:clockTime+" "+zone.split("/").pop()});
 }
 userTimeMarkers=markers;indicators();msg("Added "+markers.length+" DST-aware daily time markers.");
};
["showLondonSession","showNewYorkSession","londonStart","londonEnd","newYorkStart","newYorkEnd"].forEach(id=>$(id).addEventListener("change",drawVerticalOverlays));chart.timeScale().subscribeVisibleLogicalRangeChange(drawVerticalOverlays);window.onresize=()=>{chart.applyOptions({width:el.clientWidth,height:el.clientHeight});drawVerticalOverlays()};$("play").disabled=true;$("pause").disabled=true;
