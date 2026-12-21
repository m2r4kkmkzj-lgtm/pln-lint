'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),c=require('../viewer/core.js');
test('valid DMS and negative west',()=>a.deepEqual(c.position('N41° 30\' 00", W87° 00\' 00", +001500.00'),{lat:41.5,lon:-87,alt:1500}));
test('southern and eastern hemispheres',()=>a.deepEqual(c.position('S30° 00\' 00", E20° 30\' 00", -20'),{lat:-30,lon:20.5,alt:-20}));
test('invalid range, swapped hemispheres and altitude',()=>{for(const t of ['N90° 01\' 00",E10° 00\' 00",0','N10° 60\' 00",E10° 00\' 00",0','E10° 00\' 00",N10° 00\' 00",0','N10° 00\' 00",E10° 00\' 00",Infinity','N10° 00\' 00",E10° 00\' 60",0'])a.equal(c.position(t),null);});
test('date line unwrap in both directions',()=>{a.deepEqual(c.unwrap([179,-179,-178]),[179,181,182]);a.deepEqual(c.unwrap([-179,179,178]),[-179,-181,-182]);});
test('one degree at equator is 60NM; date line stays short',()=>a.ok(Math.abs(c.nm({lat:0,lon:179.5},{lat:0,lon:-179.5})-60.04)<.02));

test('position may omit altitude but not include an empty altitude',()=>{a.deepEqual(c.position('N52° 22\' 42.75",E13° 31\' 14.27"'),{lat:52+22/60+42.75/3600,lon:13+31/60+14.27/3600,alt:null});a.equal(c.position('N52° 22\' 42.75",E13° 31\' 14.27",'),null);});
