// REV's nominal envelope is documented; port positions are schematic pending CAD measurement.
const w=3.375*25.4,h=1.875*25.4;
export const miniPowerModule={
 name:'REV Mini Power Module',short:'REV MPM',maker:'REV Robotics',category:'Power distribution',sku:'REV-11-1956',supplemental:true,
 w,h,height:1.18*25.4,color:'#b19bdd',outline:[[0,0],[w,0],[w,h],[0,h]],holes:[4.7625,w-4.7625].flatMap(x=>[4.7625,h-4.7625].map(y=>({x,y,d:5}))),
 source:'https://www.revrobotics.com/rev-11-1956/',cadSource:'https://cad.onshape.com/documents/1f62e07e08a7bc17bb4e9263',
 verifiedEnvelope:true,verifiedPorts:false,accuracy:'Vendor nominal dimensions · schematic connector positions',
 sourceRevision:'2024+ latching WAGO version',status:'Supplemental named vendor hardware · check applicable season rules',
 geometryNote:'REV documents 3.375 × 1.875 × 1.18 in. One paired WAGO 2606 input and six paired WAGO 2601 outputs. The six outputs run along the long edge (REV drawing REV-11-1956-DR). Connector count and families are documented; plotted port positions and clearance outline are schematic, not measured CAD. Four Ø5 mm mounting holes on 76.2 × 38.1 mm centers from REV-11-1956-DR. This module distributes its supply without regulating voltage. Each ATM-fused output is rated up to 15 A, with 40 A total across the device; individual fuse choices do not validate combined loading.',
 provenance:'Current REV product page and Mini Power Module specifications, checked December 5, 2026. Vendor Onshape linked for subsequent connector-position measurement.',
 ports:[{id:'power',label:'Power input (+/−) · WAGO 2606',x:0,y:h/2,dx:-1,dy:0,kind:'power',role:'input',connector:'WAGO',conductors:2,maxCurrent:40},...Array.from({length:6},(_,i)=>({id:'ch'+i,label:'Fused output '+(i+1)+' (+/−) · WAGO 2601',x:w*(i+1)/7,y:h,dx:0,dy:1,kind:'power',role:'output',connector:'WAGO',conductors:2,maxCurrent:15}))],
 connectionClasses:[{id:'fused-outputs',label:'ATM-fused outputs (1–6, up to 15 A each)',ports:Array.from({length:6},(_,i)=>'ch'+i),kind:'power',maxCurrent:15,voltage:12,exclusive:true,note:'Choose the installed ATM fuse per circuit; total device current must remain within 40 A. Supply is not regulated.'}],
 electrical:{voltageMin:3,voltageNominal:12,voltageMax:18,regulated:false,maxCurrentAmps:40,outputMaxCurrentAmps:15,fuseType:'ATM'},
 maxTotalCurrent:40
};
