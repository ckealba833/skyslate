/* The Help page. Each feature: [picture, title, what it does, where to find it, 1 = PMDG's own tablet does not have it] */
const JET=(b)=>[
['Start here',[
 ['home','Home Screen','Every app in one place. Hold an icon to move it, and drop one on another to make a folder.','Tap the bar at the bottom of any app',1],
 ['next','Your next step','The blue card always shows what to do next, from the flight plan to the gate.','Home Screen, tap Open or Skip',1],
 ['plan','Wrong plan check','A SimBrief plan made for another aircraft is refused, and nothing is sent to yours.','Home Screen, Load plan',1],
 ['quick','Quick panel','Notifications, brightness, day and night, battery saver, sim rate and pause at descent.','Tap the bar at the top',1]]],
['Before the flight',[
 ['briefing','Briefing','Your flight, weather, NOTAMs and full flight plan, sorted into pages.','Briefing'],
 ['ground','Ground','Fuel, passengers, cargo, doors, ground power and vehicles together. Load now matches your plan.','Ground'],
 ['performance','Performance','Takeoff and landing figures. The airport, runway and weather fill in from your plan.','Performance'],
 ['ready','Ready Check','Compares fuel, weight, route, takeoff figures and altimeter with your plan, and shows what is wrong.','Ready Check',1],
 ['checklists','Checklists','Normal checklists that tick many items by themselves. Add your own normal and non-normal lists.','Checklists',1],
 ['airports','Airports','Weather, forecast, and the headwind and crosswind on every runway.','Airports',1],
 ['atc','Online controllers','Who is on VATSIM or IVAO at the airport, with frequencies and ATIS.','Airports, scroll down',1]]],
['In the air',[
 ['flight','Moving map','Your route and position on terrain, dark, light or Navigraph maps, with weather radar.','Flight'],
 ['trend','Fuel trend','Watches how fast fuel really goes down, and predicts what you land with.','Flight, left side',1],
 ['descent','Descent help','Top of descent with the wind counted in. Then it tells you if you are high or low.','Flight, left side',1],
 ['log','Flight Log','Time and fuel at each waypoint, filled in as you pass it.','Flight Log',1],
 ['charts','Charts','LIDO charts without a subscription, or Navigraph with one. Shows your position. Draw on them and pin them.','Charts',1],
 ['hold','Holding','Which entry to fly, how long to fly each leg with the wind, and how long your fuel lasts.','Holding',1],
 ['divert','Divert','The nearest airports. Tap one for its weather, best runway, fuel on landing and charts.','Divert',1],
 ...(b?[['etops','ETOPS','Entry, exit and equal time points, with live weather at your alternates.','ETOPS',1]]:[]),
 ['cold','Cold weather altitudes','Adds the right amount to your minimums when it is 5 °C or colder.','Airports, Cold weather',1]]],
['After landing',[
 ['report','Landing report','Your touchdown rate, speed, wind and runway distance after each landing.','Logbook',1]]],
['Make it yours',[
 ['wallpaper','Airline wallpapers','The wallpaper follows your livery. Add your own pictures for any airline.','Wallpapers, in this app',1],
 ['documents','Documents','Your own manuals and pictures, open on the tablet while you fly.','Documents, in this app'],
 ['notes','Notes','Write a clearance or ATIS by hand, or on a blank page.','Notes',1],
 ['eco','Battery saver','Updates the tablet less often, for smoother flying on a busy PC.','Quick panel, or Settings',1],
 ['real','On your real tablet','The whole tablet on your iPad, Android tablet or phone, by touch. Add it to its home screen for a full screen.','Settings, in this app',1]]]];
const HELP={'777':JET(1),'737':JET(0),dc6:[
['Start here',[
 ['home','Front page','Your flight in five steps, with the next one highlighted. Red notes show what needs attention.','Tap the folded corner to come back here',1],
 ['cover','Cover','Closes the tablet and saves power. Shows the time and your flight.','Tap the folded corner on the front page',1],
 ['pens','Pens and eraser','Write on any page, chart or map. Tap the same pen again to put it away.','The pens on the right edge',1],
 ['night','Night page','A warm, dark page that is easy on your eyes at night.','Settings, Screen',1]]],
['Before the flight',[
 ['summary','SimBrief plan','Loads your DC-6 plan. Without SimBrief, just enter two airports.','Plan',1],
 ['route','VOR route builder','Finds VORs between your airports and lists the radials, so you can fly without GPS.','Plan, Route',1],
 ['load','Load sheet','Fuel, passengers and cargo with your weight and balance, filled in like a paper form.','Load sheet'],
 ['gradual','Gradual loading','Fuel, passengers and cargo come aboard over about five minutes.','Settings, Load gradually',1],
 ['takeoff','Takeoff figures','V speeds and the runway you need, for your weight and weather.','Takeoff',1],
 ['checks','Checklists','Normal checklists, ticked by hand or by themselves.','Checklists',1],
 ['nonnormal','Non-normal checklists','Fire, smoke, engine failure, gear, hydraulics, ditching and more, for the simulator.','Checklists, Non-normal',1]]],
['In the air',[
 ['power','Power settings','The RPM, BMEP and fuel flow for each power setting, next to what your engines do now.','Fly, Power settings',1],
 ['fuel','Fuel in flight','Fuel left, how long it lasts, and what you land with.','Fly, Fuel in flight',1],
 ['nlog','Navigation log','Fills in the time and fuel by hand as you pass each point.','Fly, Navigation log',1],
 ['descent','Descent','When to start down, and how fast, for the cabin and the engines.','Fly, Descent',1],
 ['map','Map','Your route with VORs, NDBs and airports, drawn like a paper map.','Maps, Map',1],
 ['charts','Charts','LIDO charts with your position. No subscription needed.','Maps, Charts',1],
 ['weather','Weather','Weather at your airports in plain words.','Weather',1],
 ['atc','Online controllers','Who is on VATSIM or IVAO at your airports.','Weather, Controllers',1],
 ['landing','Landing figures','The speed over the threshold and the runway you need.','Landing',1]]],
['The aircraft',[
 ['ramp','Ramp','Doors, stairs, chocks and ground power.','Ramp'],
 ['engineer','Engineer and upkeep','The automatic flight engineer, and servicing for the engines, oil and fluids.','Engines, or Ramp, Upkeep'],
 ['history','Engine history','Keeps readings from each flight, so you see if an engine is getting worse.','Engines, History',1],
 ['smoke','Engine start smoke','Real smoke when the engines start. You can switch it off.','Settings, Startup smoke',1]]],
['Make it yours',[
 ['notes','Notes','Clearance, squawk and more, typed or written with a pen.','Notes',1],
 ['book','Flight log','Every flight you make, saved by itself.','Flight log',1],
 ['settings','Settings','Text size, pounds or kilograms, battery saver and typing with your keyboard.','Settings'],
 ['real','On your real tablet','The whole tablet on your iPad, Android tablet or phone, by touch. Add it to its home screen for a full screen.','Settings, in this app',1]]]]};
const FIX=[
['The old PMDG tablet still shows','<ul><li>Check that the card on <b>Aircraft</b> says <b>Installed</b>, not <b>Switched off</b>.</li><li>Close MSFS completely and start it again.</li><li>Remove any other add-on that changes the tablet, such as EFB+.</li></ul>'],
['My wallpapers, documents or checklists don\'t show','<p>Click <b>Apply</b> at the bottom of this window, then start MSFS again.</p>'],
['PMDG updated my aircraft','<p>The card says <b>Reinstall needed</b>. Click <b>Put it on again</b>.</p>'],
['The real tablet does not connect','<ul><li>Use the same Wi-Fi as your PC. Guest Wi-Fi does not work.</li><li>If Windows asks about the network, choose <b>Private networks</b> and <b>Allow</b>.</li><li>In Windows Settings, your Wi-Fi must be set to <b>Private network</b>.</li><li>It only connects while a PMDG aircraft with SkySlate is loaded, or while this app is open.</li></ul>'],
['Go back to the PMDG tablet','<p>Click <b>Uninstall</b> on the aircraft\'s card. PMDG\'s own files were never changed.</p>']];
