import { Anatomy, Sculpt } from './monstrocity-sculpt';

export function buildTwigwalker(rig:Anatomy,s:Sculpt){
    const {body}=rig;
    s.section(body,'bark',[[195,1291,1291,0],[222,1218,1366,43],[264,1209,1374,69],
        [321,1227,1351,61],[370,1238,1341,45],[407,1221,1355,52],[453,1291,1291,0]]);
    s.oval(body,'moss',1291,240,-44,99,84,41,false);
    const head=rig.head=s.joint(body,1291,225,49);
    s.section(head,'bark',[[130,1291,1291,0,29],[145,1254,1328,36,41],
        [174,1239,1343,53,53],[205,1241,1341,51,62],[232,1261,1319,35,77],[256,1291,1291,0,83]]);
    s.oval(head,'stone',1291,211,110,14,32,13);
    s.section(head,'leaf',[[45,1291,1291,0,11],[78,1278,1305,11,19],[138,1283,1299,10,50],[157,1291,1291,0,61]]);
    for(const side of [-1,1]){
        const x=(offset:number)=>1291+side*offset;
        const span=(y:number,offset:number,width:number,depth:number,z=0):[number,number,number,number,number]=>
            [y,x(offset)-width,x(offset)+width,depth,z];
        const eye=s.joint(head,x(32),197,102);
        rig.eyes.push(eye);
        s.oval(eye,'bark',x(32),197,102,13,16,9);
        const ear=s.joint(head,x(42),159,24);
        rig.ears.push(ear);
        s.section(ear,'leaf',[span(13,212,0,0,-37),span(33,188,20,5,-34),span(65,153,53,13,-22),
            span(93,133,69,19,-11),span(120,112,61,18,0),span(146,83,44,11,18),span(172,39,0,0,27)]);
        s.cord(ear,'bark',4,[[x(38),164,31],[x(84),127,28],[x(153),71,0],[x(198),27,-29]]);
        s.oval(head,'bark',x(58),172,27,17,17,13);
        s.cord(body,'bark',9,[[x(41),403,8],[x(66),318,-29],[x(44),281,-74],[1291,244,-79]]);
        s.oval(body,'moss',x(77),225,-16,43,52,38);
        const arm=s.joint(body,x(72),259,0);
        rig.arms.push(arm);
        s.section(arm,'bark',[span(230,72,0,0),span(259,76,33,37),span(297,91,35,36),
            span(345,119,25,26),span(374,134,0,0)]);
        s.oval(arm,'leaf',x(84),277,21,26,28,21);
        const elbow=s.joint(arm,x(127),351,0);
        rig.elbows.push(elbow);
        s.section(elbow,'bark',[span(318,121,0,0),span(350,128,23,26),span(391,148,31,33),
            span(451,166,21,19),span(484,171,26,21),span(498,171,0,0)]);
        s.cord(elbow,'moss',5,[[x(137),347,-12],[x(172),388,-11],[x(192),462,-2],[x(197),488,8]]);
        const hand=s.joint(elbow,x(166),466,0);
        rig.hands.push(hand);
        s.oval(hand,'bark',x(166),496,2,34,38,34);
        for(let j=0;j<3;j++){
            const o=167+j*14, y=568+j*18;
            s.section(hand,'bark',[span(483,o-9,0,0),span(510,o,11,12,11-j*13),
                span(549,o+2,10,11,21-j*12),span(y,o-9,12,9,32-j*9),
                span(y+12,141+j*9,13,7,36-j*6),span(y+16,117+j*6,0,0,38)]);
        }
        s.section(hand,'bark',[span(469,153,0,0),span(493,137,13,12,12),span(529,116,11,10,33),span(562,115,0,0,40)]);
        const leg=s.joint(body,x(41),421,0);
        rig.legs.push(leg);
        s.section(leg,'bark',[span(387,43,0,0),span(421,46,32,38),span(467,44,38,42),span(522,40,32,35),
            span(582,40,21,23),span(600,40,0,0)]);
        s.oval(leg,'moss',x(60),440,-17,23,49,22);
        const knee=s.joint(leg,x(41),581,0);
        rig.knees.push(knee);
        s.section(knee,'bark',[span(541,41,0,0),span(581,40,24,27),span(621,48,36,36),span(656,52,29,24),
            span(714,49,17,17),span(758,49,19,20),span(783,49,0,0)]);
        s.oval(knee,'leaf',x(40),581,21,19,26,17);
        const foot=s.joint(knee,x(41),754,0);
        rig.ankles.push(foot);
        s.section(foot,'bark',[span(717,48,0,0),span(753,49,15,20),span(797,54,32,39),span(832,65,47,52),span(845,65,0,0)]);
        for(let j=0;j<4;j++){
            s.section(foot,'bark',[span(764,48,0,0),span(798,34+j*15,9,13,29),
                span(833,16+j*33,14,22,63),span(849,15+j*38,14,21,78),span(856,15+j*38,0,0,79)]);
        }
    }
}
