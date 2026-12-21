'use strict';
(function(root){
function coord(s,max,letters) {
 const m=s.trim().match(/^([NSEW])\s*(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]$/i);
 if(!m || !letters.includes(m[1].toUpperCase())) return null;
 const deg=+m[2],min=+m[3],sec=+m[4];
 if(min>=60 || sec>=60 || deg>max || (deg===max&&(min||sec))) return null;
 return (deg+min/60+sec/3600)*(/[SW]/i.test(m[1])?-1:1);
}
function position(s){
 const p=s.split(',');
 if(p.length!==2 && p.length!==3) return null;
 const lat=coord(p[0],90,'NS'),lon=coord(p[1],180,'EW'),alt=p.length===2?null:(/^[+-]?\d+(?:\.\d+)?$/.test(p[2].trim())?Number(p[2]):NaN);
 return lat===null||lon===null||(alt!==null&&!Number.isFinite(alt))?null:{lat,lon,alt};
}
function unwrap(lons){
 return lons.reduce((a,x)=>{if(a.length){const p=a[a.length-1];x=p+((x-p+180)%360+360)%360-180;}a.push(x);return a;},[]);
}
function nm(a,b){
 const r=p=>p*Math.PI/180;
 const x=Math.sin(r(b.lat-a.lat)/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2;
 return 2*3440.065*Math.asin(Math.sqrt(Math.max(0,Math.min(1,x))));
}
const c={position,unwrap,nm};if(typeof module==='object')module.exports=c;else root.PlnCore=c;
})(globalThis);

