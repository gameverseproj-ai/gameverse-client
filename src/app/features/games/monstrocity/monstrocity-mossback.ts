import { Anatomy, Sculpt } from './monstrocity-sculpt';

export function buildMossback(rig:Anatomy, s:Sculpt) {
    const {body}=rig;
    s.section(body,'moss',[[73,513,513,0,-42],[98,378,662,78,-44],[153,318,713,122,-25],
        [235,314,710,146],[309,351,677,127],[388,391,626,105],[465,444,576,69],[496,509,509,0]]);
    // Overlapping breastplates, with the tip of the central rock over the abdomen.
    s.oval(body,'stone',504,399,67,78,59,52);
    s.section(body,'stone',[[242,517,517,0,108],[256,470,552,42,112],[281,453,595,69,103],
        [335,460,608,76,99],[373,493,574,46,107],[394,532,532,0,106]]);
    s.oval(body,'moss',510,197,-114,151,120,70,false);
    for(const side of [-1,1]){
        const x=510+side*96;
        s.oval(body,'stone',x,296,74,63,72,67);
        s.oval(body,'moss',x,165,-92,87,73,63,false);
        s.oval(body,'stone',x,242,-136,59,67,38,false);
        s.oval(body,'stone',x-side*48,321,-102,51,61,30,false);
        s.cord(body,'bark',12,[[x,129,-130],[x+side*48,234,-102],[x+side*27,344,-81],[510,450,-55]]);
    }

    const head=rig.head=s.joint(body,518,203,106);
    s.section(head,'moss',[[24,517,517,0,39],[39,466,557,49,48],[75,435,598,92,56],
        [126,424,609,97,64],[171,436,596,83,70],[218,473,559,54,79],[239,518,518,0,70]]);
    s.section(head,'stone',[[64,514,514,0,129],[79,475,554,36,129],[108,457,574,52,133],
        [141,454,576,54,138],[161,465,565,50,142],[199,473,554,38,142],[222,514,514,0,140]]);
    s.oval(head,'stone',516,136,189,24,16,19);
    s.oval(head,'moss',517,202,163,20,25,18);
    for(const side of [-1,1]){
        const x=518+side*32;
        s.oval(head,'stone',522+side*81,102,73,17,35,20);
        s.oval(head,'moss',x,90,164,27,13,17);
        const eye=s.joint(head,x,118,181);
        s.oval(eye,'stone',x,118,181,14,12,7);
        rig.eyes.push(eye);
    }
    for(const side of [-1,1]){
        // Reflect the cross sections around the sternum, keeping each side's own UVs.
        const x=(offset:number)=>508+side*offset;
        const span=(y:number,offset:number,width:number,depth:number,z=0):[number,number,number,number,number]=>
            [y,x(offset)-width,x(offset)+width,depth,z];
        const arm=s.joint(body,x(153),218,0);
        rig.arms.push(arm);
        s.section(arm,'moss',[span(104,147,0,0),span(133,159,51,56),span(179,166,80,86),
            span(236,176,81,84),span(286,188,63,65),span(349,209,61,63),span(389,213,0,0)]);
        s.oval(arm,'stone',x(174),222,44,69,60,56);
        s.oval(arm,'stone',x(190),314,26,52,48,49);
        s.oval(arm,'moss',x(172),177,61,63,27,49);
        // Weathered stones break through the moss on the outside of the shoulder.
        s.oval(arm,'stone',x(225),231,-26,33,43,47,false);
        s.oval(arm,'stone',x(202),203,-62,34,38,26,false);
        s.cord(arm,'bark',9,[[x(135),155,-39],[x(210),198,-61],[x(249),254,-5],[x(237),320,42]]);
        for(let j=0;j<3;j++){
            const a=x(148+j*21);
            // Weathered stones break through the moss on the outside of the shoulder.
        s.oval(arm,'stone',x(225),231,-26,33,43,47,false);
        s.oval(arm,'stone',x(202),203,-62,34,38,26,false);
        s.cord(arm,'bark',3,[[a,156,22],[a+side*10,126,9],[a+side*17,97+j*10,16]]);
            s.oval(arm,'moss',a+side*14,96+j*10,19,13,8,6,false);
        }
        const elbow=s.joint(arm,x(214),347,0);
        rig.elbows.push(elbow);
        s.section(elbow,'moss',[span(261,243,0,0),span(288,255,52,62),span(337,271,78,80),
            span(396,289,75,85),span(446,293,77,76),span(496,293,0,0)]);
        s.oval(elbow,'stone',x(261),387,52,52,64,44);
        s.oval(elbow,'stone',x(337),395,-28,34,52,51,false);
        s.oval(elbow,'stone',x(290),380,-69,46,47,26,false);
        s.cord(elbow,'bark',9,[[x(185),342,12],[x(240),315,-56],[x(335),362,-52],[x(357),406,14],[x(322),429,67]]);
        const hand=s.joint(elbow,x(290),451,6);
        rig.hands.push(hand);
        s.oval(hand,'moss',x(300),495,16,76,78,71);
        for(let j=0;j<3;j++){
            const off=276+j*31;
            s.oval(hand,'stone',x(off),477+j*21,65-j*12,28,35,29);
            s.oval(hand,'stone',x(off-7),523+j*21,62-j*10,25,33,26);
            s.oval(hand,'stone',x(off-25),563+j*12,46-j*9,29,25,25);
        }
        s.oval(hand,'stone',x(214),476,37,27,33,32);
        s.oval(hand,'stone',x(194),516,44,23,29,24);

        const leg=s.joint(body,x(95),449,0);
        rig.legs.push(leg);
        s.oval(leg,'moss',x(96),512,0,71,99,74);
        const knee=s.joint(leg,x(95),585,0);
        rig.knees.push(knee);
        s.section(knee,'moss',[span(513,99,0,0),span(534,102,57,64),span(581,105,80,74),
            span(645,111,80,76),span(719,114,78,67),span(764,114,0,0)]);
        s.oval(knee,'stone',x(93),586,59,50,58,39);
        s.oval(knee,'stone',x(167),625,-16,31,52,40,false);
        s.oval(knee,'stone',x(120),643,-62,42,51,24,false);
        s.cord(knee,'bark',9,[[x(45),589,62],[x(31),644,14],[x(103),666,-79],[x(180),705,-12],[x(150),727,56]]);
        const ankle=s.joint(knee,x(95),735,0);
        rig.ankles.push(ankle);
        s.section(ankle,'moss',[span(678,113,0,0),span(705,118,68,78),span(751,124,92,103,19),
            span(807,132,104,120,32),span(843,132,98,110,35),span(852,132,0,0,35)]);
        s.oval(ankle,'stone',x(139),805,-61,72,43,33,false);
        s.oval(ankle,'stone',x(206),803,8,31,34,57,false);
        for(let j=0;j<4;j++)s.oval(ankle,'stone',x(67+j*44),823,128-Math.abs(j-1.5)*18,24,33,42);
    }
}
