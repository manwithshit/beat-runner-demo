(function (global) {
"use strict";
var THREE = global.THREE;
var AXIS_X = new THREE.Vector3(1, 0, 0);
var AXIS_Y = new THREE.Vector3(0, 1, 0);
var AXIS_Z = new THREE.Vector3(0, 0, 1);
function create(model, phaseOffset) {
var names = ["Hip", "Waist", "L_Clavicle", "R_Clavicle", "L_Hand", "R_Hand", "Spine01", "NeckTwist01", "Spine02", "Head", "L_Thigh", "L_Calf", "L_Foot",
"R_Thigh", "R_Calf", "R_Foot", "L_Upperarm", "R_Upperarm", "L_Forearm", "R_Forearm"];
var parts = {};
var delta = new THREE.Quaternion();
var origin = new THREE.Vector3();
var baseX = model.position.x;
var baseY = model.position.y;
var baseZ = model.position.z;
var contacts = [
{ point: new THREE.Vector3(), strength: 0 },
{ point: new THREE.Vector3(), strength: 0 }
];
model.updateMatrixWorld(true);
for (var i = 0; i < names.length; i += 1) {
var name = names[i];
var bone = model.getObjectByName(name);
if (!bone || !bone.isBone) return null;
var inverse = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
parts[name] = {
bone: bone, rest: bone.quaternion.clone(),
pitch: AXIS_X.clone().applyQuaternion(inverse),
yaw: AXIS_Y.clone().applyQuaternion(inverse),
roll: AXIS_Z.clone().applyQuaternion(inverse)
};
}
function set(name, pitch, yaw, roll) {
var joint = parts[name];
var q = joint.bone.quaternion.copy(joint.rest);
if (pitch) q.multiply(delta.setFromAxisAngle(joint.pitch, pitch));
if (yaw) q.multiply(delta.setFromAxisAngle(joint.yaw, yaw));
if (roll) q.multiply(delta.setFromAxisAngle(joint.roll, roll));
}
var stage2 = global.Stage1 && global.Stage1.version === 2;
var phase = phaseOffset || 0;
var weight = 0;
var crouch = 0;
var sideNames = ["L", "R"];
var hip = new THREE.Vector3();
var knee = new THREE.Vector3();
var ankle = new THREE.Vector3();
var direction = new THREE.Vector3();
var forward = new THREE.Vector3(0, 0, -1);
var pole = new THREE.Vector3();
var current = new THREE.Vector3();
var desired = new THREE.Vector3();
var target = new THREE.Vector3();
var kneeTarget = new THREE.Vector3();
var turn = new THREE.Quaternion();
var parentQ = new THREE.Quaternion();
var footQ = new THREE.Quaternion();
var inverseParent = new THREE.Quaternion();
var legs = sideNames.map(function (side) {
var thigh = parts[side + "_Thigh"].bone;
var calf = parts[side + "_Calf"].bone;
var foot = parts[side + "_Foot"].bone;
thigh.getWorldPosition(hip);
calf.getWorldPosition(knee);
foot.getWorldPosition(ankle);
return {
side: side, thigh: thigh, calf: calf, foot: foot,
upper: hip.distanceTo(knee), lower: knee.distanceTo(ankle),
floor: ankle.y,
skateRest: foot.getWorldQuaternion(new THREE.Quaternion())
};
});
function smooth(from, to, value) {
var t = THREE.MathUtils.clamp((value - from) / (to - from), 0, 1);
return t * t * (3 - 2 * t);
}
function aim(bone, child, at, position) {
child.getWorldPosition(current).sub(position).normalize();
desired.copy(at).sub(position).normalize();
turn.setFromUnitVectors(current, desired);
bone.parent.getWorldQuaternion(parentQ);
turn.premultiply(inverseParent.copy(parentQ).invert()).multiply(parentQ);
bone.quaternion.premultiply(turn);
bone.updateWorldMatrix(false, true);
}
function placeSkate(leg, at, yaw, tilt) {
leg.thigh.getWorldPosition(hip);
direction.copy(at).sub(hip);
var length = THREE.MathUtils.clamp(direction.length(), Math.abs(leg.upper - leg.lower) + .01, leg.upper + leg.lower - .006);
direction.normalize();
pole.copy(forward).addScaledVector(direction, -forward.dot(direction)).normalize();
var along = (leg.upper * leg.upper + length * length - leg.lower * leg.lower) / (2 * length);
var out = Math.sqrt(Math.max(0, leg.upper * leg.upper - along * along));
kneeTarget.copy(hip).addScaledVector(direction, along).addScaledVector(pole, out);
aim(leg.thigh, leg.calf, kneeTarget, hip);
leg.calf.getWorldPosition(knee);
target.copy(hip).addScaledVector(direction, length);
aim(leg.calf, leg.foot, target, knee);
footQ.setFromAxisAngle(AXIS_Y, yaw).multiply(turn.setFromAxisAngle(AXIS_Z, tilt)).multiply(leg.skateRest);
leg.foot.parent.getWorldQuaternion(parentQ).invert();
leg.foot.quaternion.copy(parentQ.multiply(footQ));
}
var armExtension=1.28, arms = {}, reach = Infinity;
sideNames.forEach(function(side) {
var upper=parts[side+"_Upperarm"].bone, lower=parts[side+"_Forearm"].bone, hand=parts[side+"_Hand"].bone;
upper.getWorldPosition(hip); lower.getWorldPosition(knee); hand.getWorldPosition(ankle);
var a=hip.distanceTo(knee), b=knee.distanceTo(ankle);
arms[side]={upper:upper,lower:lower,hand:hand,a:a,b:b,foreRest:lower.position.clone(),handRest:hand.position.clone(),sign:Math.sign(hip.x)};
var grip=global.ToonV4.zipGrip;
var horizontal=Math.hypot(grip.halfWidth-Math.abs(hip.x),-grip.forward-hip.z);
var radius=(a+b)*armExtension-.024;
reach=Math.min(reach,hip.y+Math.sqrt(Math.max(0,radius*radius-horizontal*horizontal)));
});
var elbowPole=new THREE.Vector3(), wrist=new THREE.Vector3();
function placeHand(side,gripWorld,poleVector) {
var arm=arms[side]; arm.upper.getWorldPosition(hip);
direction.copy(gripWorld).sub(hip);
var a=arm.upper.getWorldPosition(knee).distanceTo(arm.lower.getWorldPosition(ankle));
var b=ankle.distanceTo(arm.hand.getWorldPosition(knee));
var len=THREE.MathUtils.clamp(direction.length(),Math.abs(a-b)+.0001,a+b-.0001);
direction.normalize();
pole.copy(poleVector).addScaledVector(direction,-poleVector.dot(direction)).normalize();
var along=(a*a+len*len-b*b)/(2*len);
kneeTarget.copy(hip).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
aim(arm.upper,arm.lower,kneeTarget,hip);
arm.lower.getWorldPosition(knee);
aim(arm.lower,arm.hand,gripWorld,knee);
}
function update(dt, game, pace, airHeight, landing, stumble, turnAge) {
var deathSlow = !!(game.screen === "game" && game.dead && game.deathReview && !game.deathReview.frozen);
if ((game.paused || game.dead) && !deathSlow) return contacts;
var songT = (game.dead && game.deathReview) ? game.deathReview.visualTime : (game.songTime || 0);
var onTrack = game.screen === "game";
var victory = (game.finishAt != null && !(game.autoSegue && game.lives > 0)) ||
(game.screen === "result" && game.win);
var running = onTrack && (game.running || (game.finishAt != null && global.Stage1.dual && !victory));
var action = game.activeHold ? game.activeHold.action : game.actionAnim && game.actionAnim.type;
var slide = running && (game.pose ? game.pose.low > .04 : action === "slide");
var anticipation = running && action === "jump" && airHeight < .025 && landing < .01 ? .38 : 0;
var airborne = Math.min(1, airHeight / .22);
var bracing = Math.max(landing, stumble || 0);
var rush = (running && game.rush && !game.activeHold && !stumble &&
songT >= game.rush.start && songT < game.rush.start + game.rush.duration) ? game.rush : null;
var rushMix = 0, rushSide = 1;
if (rush) {
var rAge = songT - rush.start;
var rDur = rush.duration || 0.92;
var rIn = Math.min(1, rAge / 0.14);
var rOut = rAge > rDur - 0.26 ? Math.max(0, 1 - (rAge - (rDur - 0.26)) / 0.26) : 1;
rushMix = (1 - Math.pow(1 - rIn, 3)) * rOut;
rushSide = rush.side || 1;
}
if (running && !stumble) phase = (phase + dt * (.91 + (pace - 1) * 1.06 + rushMix * .52)) % 1;
else if (victory) phase = (phase + dt * 1.4) % 6.28;
else if (!running || stumble > .8) phase = phaseOffset || 0;
var progress = (phase * 2) % 1;
var pushSide = phase < .5 ? 1 : -1;
var stroke = smooth(.12, .56, progress) * (1 - smooth(.56, .94, progress));
var recovery = smooth(.52, .70, progress) * (1 - smooth(.74, .96, progress));
var transfer = smooth(0, .21, progress);
var shift = pushSide * (2 * transfer - 1);
if (!running) shift = 0;
var grip = running && !slide ? (1 - airborne) * (1 - Math.min(1, bracing)) : 0;
weight += (shift * grip - weight) * Math.min(1, dt * 23);
var turning = turnAge >= 0;
var turnProgress = turning ? THREE.MathUtils.clamp((turnAge - .78) / 1.20, 0, 1) : 0;
var turnSway = Math.sin(turnProgress * 4 * Math.PI) * (turning ? 1 : 0);
var loading = turning ? .20 + smooth(.78, 1, turnProgress) * .48 : 0;
var compression = slide ? 1 : Math.max(anticipation, airborne * .35, bracing, loading);
var flying = game.activeHold && game.activeHold.action === "jump";
var glide = stage2 && flying ? Math.min(1, airHeight / .65) : 0;
if (game.pose && running) crouch = Math.max(game.pose.low, airborne * .35, bracing);
else crouch += (compression - crouch) * Math.min(1, dt * (bracing ? 28 : 18));
var secondary = game.bodyLean != null && global.Stage1 && global.Stage1.toonV4;
var steer = (onTrack && !victory) ? (secondary ? game.bodyLean : game.lean || 0) : 0;
var stance = turning ? (.38 + .62 * smooth(.70, 1, turnProgress)) : (onTrack && !victory) ? 1 : 0;
forward.set(turning ? -Math.sin(model.parent.rotation.y) : 0, 0,
turning ? -Math.cos(model.parent.rotation.y) : -1);
var twist = pushSide * stroke * grip + turnSway * .74;
set("Hip", -.055 * stance - .09 * rushMix, -.10 * twist + .18 * rushSide * rushMix, .11 * weight - .09 * rushSide * rushMix);
set("Waist", -(.32+.18*Math.min(1,Math.max(0,(pace-1)/.30))) * stance - (stage2 ? .43 : .32) * crouch + .24 * glide - .34 * rushMix, .07 * twist + .16 * rushSide * rushMix, .14 * weight - (secondary ? .08 : .15) * steer);
set("Spine02", -.09 * stance - .11 * stumble - .12 * rushMix, -.25 * twist + .36 * rushSide * rushMix, -(secondary ? .04 : .06) * steer + .14 * stumble);
set("Head", .21 * stance + .19 * crouch + .26 * rushMix, .05 * twist - .22 * rushSide * rushMix, -.14 * weight - .11 * stumble + (secondary ? .025*steer : 0));
var victoryBounce = victory ? Math.abs(Math.sin(phase * 3.5)) * .045 : 0;
model.position.set(baseX - .105 * weight + .06 * stumble, baseY + victoryBounce - .115 * stance - (stage2 ? .19 : .17) * crouch - .05 * rushMix, baseZ);
for (var i = 0; i < legs.length; i += 1) {
var leg = legs[i];
var sign = i ? 1 : -1;
set(leg.side + "_Thigh", 0, 0, 0);
set(leg.side + "_Calf", 0, 0, 0);
set(leg.side + "_Foot", 0, 0, 0);
var rampAmt = game.pose ? Math.min(1, Math.abs(game.pose.bank || 0)) : 0;
var rampDir = game.pose && game.pose.bank ? (game.pose.bank < 0 ? -1 : 1) : 0;
set(leg.side + "_Upperarm", -sign * twist * .50 - stumble * .64 - rampAmt * (sign === rampDir ? .72 : -.38), 0, -sign * (.30 - stumble * .55 - glide * .52 - rampAmt * .86));
if(pace>1.21 && i===1 && !glide)set("R_Upperarm",.90,0,-.26);
if(rushMix > .01 && !glide) {
var lead = sign === rushSide;
set(leg.side + "_Upperarm", (lead ? -.88 : 1.08) * rushMix, (lead ? .24 * sign : -.18 * sign) * rushMix, -sign * (.22 + (lead ? .14 : .42) * rushMix));
}
if(victory && !glide) {
var wave = Math.sin(phase * 3.5 + sign) * .12;
set(leg.side + "_Upperarm", -.42 + wave, .16 * sign, sign * (1.72 + wave));
}
if(game.slip)set(leg.side+"_Upperarm",Math.sin(phase*12+sign)*game.slip*1.6,0,sign*.30);
set(leg.side + "_Forearm", victory ? -.45 : -.30 * stance - .20 * crouch - .40 * stumble - (rushMix > .01 ? (sign === rushSide ? 1.02 : .34) * rushMix : 0), 0, 0);
}
var hanging=flying && game.zip && game.zip.gripWorld, mix=hanging?game.zip.blend:0;
set("Spine01",.08*mix,0,0);
set("NeckTwist01",-.17*mix,turning?-.23*Math.sin(Math.PI*smooth((.65),1.65,turnAge+.12)):0,0);
sideNames.forEach(function(side) {
var arm=arms[side],sign=arm.sign;
arm.lower.position.copy(arm.foreRest).multiplyScalar(1+(armExtension-1)*mix);
arm.hand.position.copy(arm.handRest).multiplyScalar(1+(armExtension-1)*mix);
var exit=game.zip && (game.zip.stage==="release" || game.zip.stage==="drop")?Math.max(0,1-(songT-game.zip.t)/.48):0;
if(exit)set(side+"_Upperarm",-exit*.35,0,sign*exit*(game.zip.stage==="drop"?1.6+.46*Math.sin((songT-game.zip.t)*24+sign):1.9));
set(side+"_Clavicle",0,0,sign*.29*mix);
set(side+"_Hand",-.69*mix,0,0);
});
if (hanging) {
set("Waist",.15*mix,0,0);set("Spine02",0,0,0);
model.position.set(baseX,baseY,baseZ);
model.updateWorldMatrix(true,true);
sideNames.forEach(function(side) {
var arm=arms[side],grip=game.zip.gripWorld;
arm.hand.getWorldPosition(wrist);
target.set(arm.sign*global.ToonV4.zipGrip.halfWidth,grip.y,grip.z);
wrist.lerp(target,mix);
elbowPole.set(arm.sign,0,-.45);
placeHand(side,wrist,elbowPole);
});
}
model.updateWorldMatrix(true, true);
if (onTrack && !victory && model.parent) {
model.parent.getWorldPosition(origin);
legs.forEach(function (leg, i) {
var sign = i ? 1 : -1;
var moving = sign === pushSide;
var extension = moving ? stroke * grip : 0;
var lift = moving ? recovery * grip : 0;
var rampAir = game.pose ? Math.min(1, Math.abs(game.pose.bank || 0)) : 0;
ankle.set(
origin.x + sign * (.175 + extension * .35 + stumble * .07 + rampAir * .06),
origin.y + leg.floor + lift * .115 + airborne * .10 + rampAir * (sign === (game.pose && game.pose.bank < 0 ? -1 : 1) ? .16 : .07),
origin.z - .075 + extension * .20 + airborne * sign * (stage2 ? .13 : .055) - rampAir * .09
);
if (hanging) { ankle.x=origin.x+sign*.12; ankle.y+=.11; ankle.z-=.18; }
var skateYaw = -sign * (.07 + extension * .34);
if (turning) {
var stepIndex = i;
var first = smooth(0, 1, turnProgress * 4 - stepIndex);
var second = smooth(0, 1, turnProgress * 4 - stepIndex - 2);
var footTurn = Math.PI * (1 - (.52 * first + .48 * second));
var liftPulse = Math.sin(first * Math.PI) + Math.sin(second * Math.PI);
var radius = .175 + .10 * liftPulse;
ankle.set(origin.x + sign * radius * Math.cos(footTurn),
origin.y + leg.floor + liftPulse * .17,
origin.z - .075 - sign * radius * Math.sin(footTurn));
skateYaw += footTurn;
}
placeSkate(leg, ankle, skateYaw, -sign * extension * .24);
leg.foot.getWorldPosition(contacts[i].point);
contacts[i].strength = running && airHeight < .08 ? 1 - Math.min(1, lift * 4 + extension * .62) : 0;
});
} else {
contacts.forEach(function (contact) { contact.strength = 0; });
}
return contacts;
}
update.reach=reach;update.placeHand=placeHand;return update;
}
global.PrototypeSkater = { create: create };
})(window);
