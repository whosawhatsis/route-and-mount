// Vendor CANcoder wired PCB/housing measurements in mm. Pigtail lengths are separate.
const inch=25.4,minX=-.40088311632608814,maxZ=.655;
const xy=(x,y)=>({x:(x-minX)*inch,y:(maxZ+y)*inch});
const contact=(x,y,label,polarity)=>({...xy(x,y),label,polarity});
const wirePort=(id,label,x,y,kind,pins)=>({id,label,...xy(x,y),kind,dx:0,dy:-1,connector:'pigtail',pigtail:true,conductors:2,awg:'22',pins,leadLengthMM:304.8,positionBasis:'Actual PCB V+ or CAN-H solder-pad position used as pair anchor; pins locate both conductors. Not the free end of the12in pigtail.'});
const w=.8017662326521762*inch,h=(.655+.3815082652754129)*inch;
export const cancoderParts={
 cancoder:{
  name:'CANcoder · wired',short:'CANcoder',maker:'CTR Electronics',category:'Sensors',color:'#67bca7',supplemental:true,canAddressable:true,
  w,h,height:.352*inch,outline:[[0,0],[w,0],[w,h],[0,h]],holes:[[-.25375,-.1465],[.25375,.1465]].map(([x,y])=>({...xy(x,y),d:.104*inch})),
  mountingNote:'The two housing bores accept the supplied #3-48 screws. Align the sensor with the magnet and shaft as shown in the CTRE guide.',
  ports:[
   wirePort('power','Power · red / black',.19,-.54,'power',[contact(.19,-.54,'V+','positive'),contact(-.19,-.54,'GND','negative')]),
   wirePort('can','CAN pair1 · yellow / green',.06,-.45,'can',[contact(.06,-.45,'H','high'),contact(-.07,-.45,'L','low')]),
   wirePort('can-out','CAN pair2 · yellow / green',.06,-.54,'can',[contact(.06,-.54,'H','high'),contact(-.07,-.54,'L','low')])
  ],
  verifiedEnvelope:true,verifiedPorts:true,accuracy:'Vendor wired-layout CAD envelope and six solder-pad positions',
  source:'https://store.ctr-electronics.com/products/cancoder',cadSource:'https://ctre.download/cad/Cancoder_CAD.zip',
  sourceRevision:'Vendor-linked2019PCB/housingCAD; wiring layout matched to2023user guide',
  provenance:'PCB Assembly.STEP six pad bodies4338,5515,6952,9798,15257,16667. Userguide wiring photo confirms outer pads power and inner two rows CANL/CANH. Current product specifies one power pair and two CAN pairs,22AWG,12in leads.',
  geometryNote:'Wired solder-lead version only. Full rectangular housing clearance includes tabs; mounting bores not emitted. PCB XY maps to housing X/-Z: appX=(PCB X+.40088311632608814)*25.4,appY=(.655+PCB Y)*25.4. Pair anchors use V+/H contact positions to avoid nearly coincident pair centers. Pins locate actual six pads. Free pigtail ends are movable;12in lead length is metadata and is not automatically added to cut lengths. Do not use these solder-pad coordinates as Molex-SL socket locations.',
  electrical:{voltageMin:6,voltageMax:16,currentMaxAmps:.06},
  status:'Supplemental named vendor hardware · check applicable season rules'
 }
};
