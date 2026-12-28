// Hyperscale rules: one tick = one game second, DAY ticks = one game day.
// The whole career is one plain JSON object (HS.create / HS.newCareer), so it
// saves to disk and travels over the wire as is. Its random numbers come from
// st.rs, so a saved career replays exactly.
export { HS, default } from './engine.js';

/** Player actions the server accepts from clients: HS[op](state, ...args). Everything else is read-only. */
export const ACTIONS = [
  'buyRack', 'installServer', 'installSwitch', 'buyInfra', 'buyNetGear', 'buyFirewall', 'unlockZone', 'cable', 'unplug', 'fitBlanks', 'turnRack',
  'buyContainment', 'buyOptic', 'addLink', 'upgradeLink', 'dropLink', 'signCustomer', 'assign', 'addVM', 'removeVM', 'autoAssignRack',
  'createSubnet', 'addRule', 'removeRule', 'addRule443', 'addRuleSsh', 'blockAttack', 'startProject', 'boostProject', 'upgradePart', 'addPsu',
  'repair', 'replace', 'refuel', 'swapFilter', 'swapBattery', 'resetBreaker', 'resetGenerator', 'testGenerators', 'hireTech',
  'patchServer', 'unpatchServer', 'patchAll', 'moveDevice', 'compactRack', 'buyRackUps', 'mountFirewall', 'buyLicense', 'buyFloor', 'orderKit', 'placeKit', 'openSite', 'buyFiber',
  'patchJack', 'unpatchJack', 'patchMgmt', 'unpatchMgmt', 'mgmtUplink', 'plugWire', 'unplugEnd', 'replugWire', 'removeWire', 'fitModule', 'pullModule', 'buyPanel', 'setSwitchSide', 'setFailover', 'serverOp', 'setupAll',
  'buyShelf', 'orderPart', 'stockOrder', 'fitPart', 'sellSpare', 'copySetup', 'orderFit', 'doJob', 'cancelJobs',
  'buyTransformer', 'setBreaker', 'buyRun', 'buyAts', 'throwLever', 'resetSide', 'buyBusway', 'tapRack', 'untapRack', 'resetTap', 'setLabel',
  'buyPipe', 'serviceGear', 'orderFuel',
  'dedicate', 'claimTicket', 'scrubDdos', 'bidRfp', 'declineRfp', 'signSmall', 'rebootCore', 'sellDevice', 'buyRefurb',
  'assignTech', 'trainTech', 'fireTech', 'answerGrowth', 'moveToRack', 'saveTemplate', 'dropTemplate', 'applyTemplate', 'addTask', 'doneTask', 'dropTask', 'startDrill', 'pickPerk', 'paintRack', 'nameRack', 'nameZone', 'renameCompany', 'setBrand', 'buyTray', 'matchPoach', 'winBack', 'buyRival',
];
