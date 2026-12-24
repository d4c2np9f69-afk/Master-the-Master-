// Every tab of the app and the line that opens it, for the tests that look at all of them (page.evaluate(js)).
const nav = (s, id) => `hccSection('${s}',document.getElementById('snav-${id || s}'))`;
module.exports = [['home', nav('home')], ['hmap', nav('hmap')], ['inventory', nav('inv')], ['weather', nav('weather')], ['irrigation', nav('irrigation', 'yard')],
  ...['dashboard', 'services', 'history', 'parts', 'diagnostics', 'upgrades', 'specs'].map((t) => ['yard ' + t, `${nav('yard')};document.querySelector('.tabcat-${t}').click()`]),
  ...['status', 'diag', 'maint', 'trip', 'assist', 'settings'].map((t, i) => ['car ' + t, `${nav('car')};carSwitchVehicle('merc');document.querySelectorAll('#car-merc-tabs .car-tab')[${i}].click()`]),
  ...['status', 'specs', 'maint', 'mods'].map((t, i) => ['truck ' + t, `${nav('car')};carSwitchVehicle('ford');document.querySelectorAll('#car-ford-tabs .car-tab')[${i}].click()`]),
  ['studio', nav('studio')], ['guardian', `hccSection('guardian',document.getElementById('snav-guardian')||document.getElementById('snav-home'))`]];
