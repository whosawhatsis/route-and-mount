// Coordinates are millimeters in a top view, origin at the full envelope's top-left.
// Vendor CAD extraction and coordinate transforms are recorded in references/vendor-cad/evidence.json.
const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
const port=(id,label,x,y,kind,dx,dy,extra={})=>({id,label,x,y,kind,dx,dy,...extra});
const rounded=(w,h,r)=>Array.from({length:4},(_,q)=>Array.from({length:9},(_,i)=>{
 const cx=q===0||q===3?r:w-r,cy=q<2?r:h-r,a=(-Math.PI+q*Math.PI/2)+i*Math.PI/16;
 return[cx+r*Math.cos(a),cy+r*Math.sin(a)];
})).flat();
const cp=(x,y)=>[(x+2.66732283464567)*25.4,(1.40748031496063-y)*25.4];
const corePort=(id,label,x,y,kind,dx,dy,extra={})=>{const p=cp(x,y);return port(id,label,p[0],p[1],kind,dx,dy,{entryZ:1,...extra});};
const core={
 w:135.5,h:71.5,height:28.624,outline:rounded(135.5,71.5,3),
 holes:[{x:3.75,y:3.75,d:4.4958},{x:131.75,y:3.75,d:4.4958},{x:3.75,y:67.75,d:4.4958},{x:131.75,y:67.75,d:4.4958}],
 ports:[
  corePort('power','Power input',-1.9685,1.11575,'power',0,-1,{positionBasis:'CAD power connector feature axis; contact separation omitted in simplified model'}),
  corePort('bridge','Motioncore bridge',-1.5028545,1.0322825,'signal',0,-1),
  corePort('link','USB-C link',-.8361225,1.1157475,'signal',0,-1),
  ...[-.19311,.34626,.88563,1.425,1.96437].map((x,i)=>corePort('can'+i,'CAN '+i,x,1.123819,'can',0,-1,{positionBasis:'Center of CAD connector opening; pair pins are not resolved in simplified housing model'})),
  corePort('eth','Ethernet',2.116264,.248,'ethernet',1,0),
  corePort('io','Smart I/O bank (0–5)',-1.13189,-1.0826775,'signal',0,1,{positionBasis:'Center of six-connector bank, not an individual Smart I/O channel'}),
  corePort('rsl','Robot signal light',-2.3521655,-.855315,'signal',0,1),
  corePort('i2c','I²C bank (0–1)',2.1992125,-.744882,'signal',1,0),
  ...[.33315,.772782,1.212415,1.652048].map((x,i)=>corePort('usb'+i,'USB '+i,x,-.9276435,'signal',0,1))
 ],
 verifiedEnvelope:true,verifiedPorts:true,
 accuracy:'Vendor STEP envelope, mounting bores and connector opening centers',
 source:'https://docs.limelightvision.io/docs/resources/downloads',
 cadSource:'https://downloads.limelightvision.io/cad/SYSTEMCORE_SIMPLIFIED_STEP.step',
 geometryNote:'Production vendor simplified STEP dated 2026-11-19. Port anchors are housing opening/group centers, not individual contact pins. Bank anchors group multiple connectors. Top-facing connectors enter along Z; dx/dy are editable projected routing lead directions. Outline corner arcs are sampled at 11.25°.'
};
const fp=(x,z)=>[(x+2.25)*25.4,(.716-z)*25.4];
const fpin=(x,z,label,polarity)=>{const p=fp(x,z);return{x:p[0],y:p[1],label,polarity};};
const fport=(id,label,x,z,kind,dx,dy,extra={})=>{const p=fp(x,z);return port(id,label,p[0],p[1],kind,dx,dy,{entryZ:1,...extra});};
const fxs={
 w:114.3,h:36.3728,height:32.4104,outline:rect(114.3,36.3728),
 outlineBasis:'Conservative rectangular clearance envelope; exact molding silhouette not claimed',
 holes:[{x:6.35,y:18.1864,d:5.334},{x:107.95,y:18.1864,d:5.334}],
 ports:[
  fport('power','12V power terminals',.960197,0,'power',1,0,{pins:[fpin(.960197,.4,'+','positive'),fpin(.960197,-.4,'−','negative')]}),
  fport('can','CAN H / L terminals',1.259803,0,'can',1,0,{pins:[fpin(1.259803,-.15,'H','high'),fpin(1.259803,.15,'L','low')]}),
  fport('motor','Motor A / B / C terminals',-.140197,0,'power',-1,0,{conductors:3,pins:[fpin(-.140197,-.4,'A','phaseA'),fpin(-.140197,0,'B','phaseB'),fpin(-.140197,.4,'C','phaseC')]}),
  fport('encoder','JST motor sensor',-1.309705,0,'signal',-1,0,{positionBasis:'CAD JST connector shell center'})
 ],
 verifiedEnvelope:true,verifiedPorts:true,
 accuracy:'Vendor STEP mounting envelope, holes and terminal axes',
 source:'https://store.ctr-electronics.com/products/talon-fxs',
 cadSource:'https://github.com/CrossTheRoadElec/Device-CADs/raw/refs/heads/master/Talon_FXS_CAD/Talon%20FXS%20CAD.zip',
 geometryNote:'The full envelope includes the 4.5in mounting flange; the plastic housing is about 3.055in long. Terminal axes come from CYLINDRICAL_SURFACE features in vendor STEP. Motor phases are three conductors, not a red/black pair. Top-facing terminals enter along Z; dx/dy are projected routing leads.'
};
const srxW=30.48,srxH=70.3834;
const srx={
 w:srxW,h:srxH,height:30.0448,outline:rect(srxW,srxH),outlineBasis:'Conservative rectangular housing clearance envelope; exact molding silhouette not claimed',holes:[],
 ports:[
  port('power','12V power pigtails',15.24,0,'power',0,-1,{pins:[{x:5.49,y:0,label:'+',polarity:'positive'},{x:24.99,y:0,label:'−',polarity:'negative'}],pigtail:true}),
  port('can','CAN / PWM pigtail',24.779,0,'can',0,-1,{pigtail:true}),
  port('motor','Motor pigtails',15.24,srxH,'power',0,1,{pins:[{x:5.49,y:srxH,label:'M1',polarity:'positive'},{x:24.99,y:srxH,label:'M2',polarity:'negative'}],pigtail:true}),
  port('encoder','Data port',15.28,22.132,'signal',0,-1,{entryZ:-1})
 ],
 verifiedEnvelope:true,verifiedPorts:true,
 accuracy:'Vendor STEP body envelope and pigtail exits',
 source:'https://store.ctr-electronics.com/products/talon-srx',
 cadSource:'https://github.com/CrossTheRoadElec/Device-CADs/raw/refs/heads/master/TALON_SRX_CAD/Talon_SRX_14-838288.zip',
 geometryNote:'Envelope is the rigid housing, excluding flexible factory leads. Pigtail anchors are wire exit positions; lead lengths and connector tails are not part of board-level routing length. Mounting/retention holes are not claimed; rectangle is a conservative housing clearance envelope.'
};
export const vendorFootprints={
 systemcore:core,
 'catalog-systemcore-2-gb':structuredClone(core),
 'catalog-talon-fxs':fxs,
 'catalog-talon-srx':srx
};

Object.assign(vendorFootprints,{
  "catalog-power-distribution-panel": {
    "w": 192.67545544437021,
    "h": 120.93320621935243,
    "height": 36.151,
    "outline": [
      [
        0,
        0
      ],
      [
        192.67545544437021,
        0
      ],
      [
        192.67545544437021,
        120.93320621935243
      ],
      [
        0,
        120.93320621935243
      ]
    ],
    "outlineBasis": "Conservative full fitted vendor assembly envelope; housing and breaker silhouette not claimed",
    "holes": [
      {
        "x": 5.202527722185117,
        "y": 8.269603109676215,
        "d": 5.334
      },
      {
        "x": 5.202527722185117,
        "y": 112.6636031096762,
        "d": 5.334
      },
      {
        "x": 187.47292772218512,
        "y": 8.269603109676215,
        "d": 5.334
      },
      {
        "x": 187.47292772218512,
        "y": 112.6636031096762,
        "d": 5.334
      }
    ],
    "ports": [
      {
        "id": "battery",
        "label": "Battery lug studs",
        "x": 9.330027722185115,
        "y": 58.136153109676215,
        "kind": "power",
        "dx": -1,
        "dy": 0,
        "entryZ": 1,
        "pins": [
          {
            "x": 10.663527722185114,
            "y": 78.98320310967621,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 7.996527722185114,
            "y": 37.28910310967621,
            "label": "\u2212",
            "polarity": "negative"
          }
        ]
      },
      {
        "id": "ch0",
        "label": "Channel 0",
        "x": 42.766587722185115,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch1",
        "label": "Channel 1",
        "x": 62.76654772218511,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch2",
        "label": "Channel 2",
        "x": 82.76650772218511,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch3",
        "label": "Channel 3",
        "x": 102.76646772218511,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch4",
        "label": "Channel 4",
        "x": 121.9155277221851,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch5",
        "label": "Channel 5",
        "x": 136.9015277221851,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch6",
        "label": "Channel 6",
        "x": 151.8875277221851,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch7",
        "label": "Channel 7",
        "x": 166.87352772218512,
        "y": 117.8660311096762,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch8",
        "label": "Channel 8",
        "x": 175.61112772218513,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch9",
        "label": "Channel 9",
        "x": 160.6251277221851,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch10",
        "label": "Channel 10",
        "x": 145.6391277221851,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch11",
        "label": "Channel 11",
        "x": 130.6531277221851,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch12",
        "label": "Channel 12",
        "x": 103.76659272218511,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch13",
        "label": "Channel 13",
        "x": 83.76663272218511,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch14",
        "label": "Channel 14",
        "x": 63.76667272218511,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "ch15",
        "label": "Channel 15",
        "x": 43.76671272218512,
        "y": 3.067175109676221,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "entryZ": 0,
        "positionBasis": "Paired output connector exterior face center; grouped poles"
      },
      {
        "id": "can",
        "label": "CAN terminal bank",
        "x": 15.235527722185116,
        "y": 102.89450910967622,
        "kind": "can",
        "dx": -1,
        "dy": 0,
        "entryZ": 1,
        "positionBasis": "Four-terminal connector bank center, not individual contacts"
      }
    ],
    "verifiedEnvelope": true,
    "verifiedPorts": true,
    "accuracy": "Vendor STEP fitted envelope, mounting axes and connector group positions",
    "source": "https://store.ctr-electronics.com/products/power-distribution-panel",
    "cadSource": "https://github.com/CrossTheRoadElec/Device-CADs/blob/master/PDP_CAD/3D/PDP_rev_1.0.STEP",
    "geometryNote": "Older PDP: 16 branch channels; 0\u20133 and 12\u201315 are larger 40A connector groups. Coordinates use paired connector exterior-face centers. Main input uses one of the parallel lug studs per polarity; the optional alternate stud and low-current auxiliary output connectors are not yet modeled. CAD includes breakers that extend beyond the rigid enclosure. This clearance rectangle deliberately retains that fitted envelope."
  },
  "catalog-power-distribution-panel-2-0": {
    "w": 234.95329012876215,
    "h": 106.68,
    "height": 31.496,
    "outline": [
      [
        0,
        0
      ],
      [
        234.95329012876215,
        0
      ],
      [
        234.95329012876215,
        106.68
      ],
      [
        0,
        106.68
      ]
    ],
    "outlineBasis": "Conservative full vendor assembly clearance rectangle; exact silhouette not claimed",
    "holes": [
      {
        "x": 228.60164506438156,
        "y": 7.366000000000007,
        "d": 4.9784
      },
      {
        "x": 228.60164506438156,
        "y": 99.314,
        "d": 4.9784
      },
      {
        "x": 6.351645064381572,
        "y": 7.366000000000007,
        "d": 4.9784
      },
      {
        "x": 6.351645064381572,
        "y": 99.314,
        "d": 4.9784
      }
    ],
    "ports": [
      {
        "id": "battery",
        "label": "Battery input studs",
        "x": 219.93264506438157,
        "y": 53.34,
        "kind": "power",
        "dx": 1,
        "dy": 0,
        "entryZ": 1,
        "pins": [
          {
            "x": 213.40864506438157,
            "y": 26.750000000000004,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 226.45664506438158,
            "y": 79.93,
            "label": "\u2212",
            "polarity": "negative"
          }
        ]
      },
      {
        "id": "ch0",
        "label": "Channel 0",
        "x": 192.6565450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 196.40654506438162,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 188.9065450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch1",
        "label": "Channel 1",
        "x": 177.6565450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 181.4065450643816,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 173.9065450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch10",
        "label": "Channel 10",
        "x": 41.056345064381574,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 44.806345064381574,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 37.30634506438159,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch11",
        "label": "Channel 11",
        "x": 26.05634506438159,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 29.806345064381574,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 22.306345064381603,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch12",
        "label": "Channel 12",
        "x": 27.300945064381565,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 23.550945064381565,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 31.050945064381565,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch13",
        "label": "Channel 13",
        "x": 42.300945064381565,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 38.55094506438155,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 46.05094506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch14",
        "label": "Channel 14",
        "x": 57.30094506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 53.55094506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 61.05094506438157,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch15",
        "label": "Channel 15",
        "x": 72.30094506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 68.55094506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 76.05094506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch16",
        "label": "Channel 16",
        "x": 87.30094506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 83.55094506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 91.05094506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch17",
        "label": "Channel 17",
        "x": 102.30094506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 98.55094506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 106.05094506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch18",
        "label": "Channel 18",
        "x": 118.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 115.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 122.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch19",
        "label": "Channel 19",
        "x": 133.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 130.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 137.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch2",
        "label": "Channel 2",
        "x": 162.6565450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 166.4065450643816,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 158.9065450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch20",
        "label": "Channel 20",
        "x": 148.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 145.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 152.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch21",
        "label": "Channel 21",
        "x": 163.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 160.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 167.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch22",
        "label": "Channel 22",
        "x": 178.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 175.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 182.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch23",
        "label": "Channel 23",
        "x": 193.90114506438158,
        "y": 106.68,
        "kind": "power",
        "dx": 0,
        "dy": 1,
        "pins": [
          {
            "x": 190.15114506438158,
            "y": 106.68,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 197.65114506438158,
            "y": 106.68,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch3",
        "label": "Channel 3",
        "x": 147.6565450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 151.4065450643816,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 143.9065450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch4",
        "label": "Channel 4",
        "x": 132.6565450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 136.4065450643816,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 128.9065450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch5",
        "label": "Channel 5",
        "x": 117.65654506438159,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 121.40654506438159,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 113.90654506438159,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch6",
        "label": "Channel 6",
        "x": 101.05634506438159,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 104.80634506438159,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 97.30634506438159,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch7",
        "label": "Channel 7",
        "x": 86.05634506438159,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 89.80634506438159,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 82.30634506438159,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch8",
        "label": "Channel 8",
        "x": 71.05634506438159,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 74.80634506438159,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 67.30634506438159,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      },
      {
        "id": "ch9",
        "label": "Channel 9",
        "x": 56.0563450643816,
        "y": 0.0,
        "kind": "power",
        "dx": 0,
        "dy": -1,
        "pins": [
          {
            "x": 59.8063450643816,
            "y": 0.0,
            "label": "+",
            "polarity": "positive"
          },
          {
            "x": 52.3063450643816,
            "y": 0.0,
            "label": "\u2212",
            "polarity": "negative"
          }
        ],
        "entryZ": 0,
        "positionBasis": "Exterior connector face center; individual poles matched to red/black STEP surface colors"
      }
    ],
    "verifiedEnvelope": true,
    "verifiedPorts": true,
    "accuracy": "Vendor STEP envelope, mounting axes, 24 connector pairs and input studs",
    "source": "https://store.ctr-electronics.com/products/pdp-2",
    "cadSource": "https://github.com/CrossTheRoadElec/Device-CADs/blob/master/PDP2.0_CAD/PDP_2.0_release.STEP",
    "geometryNote": "This passive panel has 24 branch outputs and no CAN port. Full envelope includes connector overhang. Coordinates are exterior connector face centers; individual red/black pole positions are from vendor solid bounds and CAD colors. Main input studs are top-facing. Flexible wire tails, lugs and installed breaker height are not included in 2D route lengths."
  }
});
