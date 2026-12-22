/* ---------- non-normal checklists: short steps based on Section VI of the DC-6 operation manual ----------
 * A row is [item, action]. "?" starts a branch, "!" is a warning, "-" a note, ">" opens another list, and "=" repeats another list's rows. */
const DC6_NN = [
    ["Fire and smoke", [
        ["engfire", "Engine fire in flight", "The engine's fire handle and both CO2 handles light up.", [
            ["Propeller master control", "Manual"], ["Propeller, failed engine", "Feather"], ["Mixture, failed engine", "Idle cut-off"], ["Lit fire handle", "Pull fully out"],
            ["!", "Everything above comes first, before the rest."],
            ["Crew oxygen masks", "On, 100%"], ["One CO2 handle", "Pull fully out"],
            ["Cowl flaps", "Open until the fire is out"], ["Gear and flaps", "Check"], ["Fuel booster pump", "Off"], ["Generator", "Off"], ["Ignition", "Off"], ["Fuel selector", "Off"], ["Crossfeed", "Off"], ["Carburetor heat", "Cold"],
            ["?", "The fire is still burning, or comes back"], ["!", "Use the second CO2 only when the first has clearly not worked."], ["Same fire handle", "Pull fully out again"], ["Other CO2 handle", "Pull fully out"],
            ["?", "Then"], ["Landing", "As soon as practicable"], ["!", "Never restart this engine. Leave gear and flaps up until the last possible moment before landing."]]],
        ["startfire", "Fire during engine start", "Fuel burns in the intake while starting.", [
            ["Engine", "Keep it turning"], ["-", "Keep turning until the burning fuel is drawn in or the fire is out."]]],
        ["prelim", "Smoke or fire, first steps", "Any smoke or fire in the cabin, cockpit or holds. Do these before you fight the fire.", [
            ["Crew oxygen masks", "On, 100%"], ["All combustion heaters", "Off"], ["Cockpit temperature control", "Normal"], ["Windshield heat", "Off"], ["Cooling turbine", "Off"], ["Cabin temperature control", "Fully counterclockwise"], ["Fuel booster pumps", "Off"], ["Alcohol system", "Off"], ["Fuel crossfeed", "Off"], ["Hydraulic system", "Off, bypassed"], ["Passenger oxygen", "Off"],
            ["?", "Then choose what you found"], [">", "underfire"], [">", "undersmoke"], [">", "heaterfire"], [">", "elec"], [">", "vent"], [">", "evac"]]],
        ["underfire", "Fire below the floor", "A hold or compartment fire handle and both CO2 handles light up.", [
            [">", "prelim", "Do the first steps before this"], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["!", "If this valve stays closed, a dangerous amount of CO2 gets into the cockpit and cabin."],
            ["Passengers", "Sit upright, first three rows move aft"], ["Lit fire handle", "Pull out"], ["One CO2 handle", "Pull out"], ["Compartment", "Inspect"], ["-", "CO2 vapor looks like smoke, so look carefully."],
            ["!", "Don't use the second CO2 bank unless you can see that the fire is still burning. Both banks together can be dangerous to breathe."],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Cabin superchargers", "Leave declutched"]]],
        ["undersmoke", "Smoke warning below the floor", "Only the smoke light is on for a compartment.", [
            [">", "prelim", "Do the first steps before this"], ["Smoke reset button", "Push"], ["-", "If the light stays off, it was probably a false warning. Look anyway."], ["Compartment", "Inspect through the floor viewer"], ["Compartments beside it", "Inspect if needed"],
            ["?", "You see fire"], ["Viewer", "Remove, close and latch the cover"], [">", "underfire"], ["?", "You see no fire"], [">", "evac"]]],
        ["heaterfire", "Cabin heater fire", "The cabin heater fire light is on.", [
            ["-", "If the heater compartment fire handle and the CO2 handles are lit too, use the main CO2 system instead of the heater panel."],
            [">", "prelim", "Do the first steps before this"], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["!", "If this valve stays closed, a dangerous amount of CO2 gets into the cockpit and cabin."],
            ["Cabin heater selector, under the cover", "Press"], ["Wait", "5 to 10 seconds"], ["CO2 discharge button", "Push"], ["Compartment", "Inspect"],
            ["?", "It needs more CO2"], ["Heater compartment fire handle", "Pull fully out"], ["One CO2 handle", "Pull"], ["Compartment", "Inspect again"],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Cabin heater", "Leave off"], ["Cabin superchargers", "Leave declutched"], ["-", "The airfoil heaters may be used again, but not with heater fuel crossfeed."]]],
        ["airfoilfire", "Airfoil heater fire", "A wing or tail heater fire light is on.", [
            ["Crew oxygen masks", "On if the main CO2 is used"], ["Airfoil and cabin heater masters", "Off, with the gang bar"], ["Heater selector by the light", "Press"], ["Wait", "5 to 10 seconds"], ["CO2 discharge button", "Push, hold about 2 seconds"], ["Tail compartment, for a tail fire", "Inspect"],
            ["?", "It needs more CO2, from the main system"], ["CO2 cylinder selector", "Other bank"], ["CO2 discharge button", "Push again"], ["CO2 handle of each used bank", "Pull, to show it is empty"],
            ["?", "The fire is not under control"], ["Landing", "As soon as possible"], ["?", "The fire is out"], ["Landing", "As soon as practicable"], ["Airfoil heaters", "Leave all off"], ["-", "The cabin heater may be used if needed, but not with heater fuel crossfeed."]]],
        ["elec", "Electrical fire", "Smoke or fire that is clearly electrical.", [
            [">", "prelim", "Do the first steps before this"],
            ["?", "You know where it comes from"], ["Emergency instrument power and lights", "On"], ["Battery and generators", "Off"], ["Hand fire extinguisher", "Use"], ["!", "The gas from this extinguisher on hot surfaces is very poisonous. Don't breathe it."], ["Circuit breaker of the burned circuit", "Check it is out"], ["Power", "Restore"],
            ["?", "You don't know where it comes from"], ["All circuit breakers", "Out"], ["Generators and field breakers", "Set, one at a time"], ["Battery", "On"], ["One inverter", "On"], ["Voltage regulator blower", "On"], ["Other circuit breakers", "Set, one at a time"], ["Circuit that smokes", "Leave off"]]],
        ["vent", "Smoke from the air vents", "Smoke or vapor in the ventilation.", [
            [">", "prelim", "Do the first steps before this"], ["-", "Those steps turn off the heaters and the cooling turbine. Go on only if the smoke continues."], ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["Compartments below the floor", "Inspect"], ["Landing", "As soon as practicable"]]],
        ["evac", "Clear heavy smoke", "Thick smoke in the cabin or cockpit.", [
            ["=", "down"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Fully open"], ["Cockpit door", "Closed"], ["Side windows and clear view panels", "Closed"], ["-", "A clear view panel may be opened for a moment to help the pressure out."],
            ["?", "Smoke is still thick, and the cabin has no pressure"], ["Door or hatch nearest the smoke", "Open to the detent"], ["!", "Be very careful. An outside door can jump open two or three feet in flight."]]]]],
    ["Engines and propellers", [
        ["tofail", "Engine failure on takeoff", "", [
            ["?", "Below V1"], ["All throttles", "Closed"], ["Airplane", "Stop"],
            ["?", "Above V1"], ["Gear, once safely airborne", "Up"], ["Propeller, failed engine", "Feather at once"], ["Cowl flaps, failed engine", "Closed"], ["Climb", "Straight ahead, takeoff power"], ["Flaps, at a safe altitude", "Up"], ["Power, other engines", "Reduce to rated (METO)"], [">", "feather", "Then finish securing the engine"]]],
        ["feather", "Shut down an engine", "For a failed or damaged engine without fire.", [
            ["-", "If engine 2 or 3 is the one to feather, first put the propeller synchronizer on the other inboard engine."],
            ["Propeller master control", "Manual"], ["Propeller, failed engine", "Feather"], ["Mixture, failed engine", "Idle cut-off"], ["Fire handle, after it feathers", "Pull fully out"], ["!", "Everything above comes first, before the rest."],
            ["Cowl flaps", "Closed"], ["Gear and flaps", "Check"], ["Fuel booster pump", "Off"], ["Generator", "Off"], ["Ignition", "Off"], ["Fuel selector", "Off"], ["Crossfeed", "Off"],
            ["?", "It will not feather and keeps turning, with no fire"], ["Fire handle", "Push half way in, to the oil-on detent"], ["-", "This lets oil reach the engine so it doesn't seize. Fuel and hydraulic fluid stay shut off."]]],
        ["unfeather", "Unfeather and restart", "Never after an engine fire.", [
            ["Booster pump", "Low"], ["Generator", "On"], ["Ignition", "Both"], ["Cowl flaps", "As needed"], ["Fire handle", "Fully in"], ["Fuel selector and crossfeed", "As needed"], ["Airspeed", "135 kt or less"], ["Throttle", "Closed"],
            ["Propeller governor", "Lowest RPM, light on"], ["Feathering button", "Pull 2 seconds at most, release"], ["!", "Never hold it longer than 2 seconds, or the propeller can go into reverse."], ["Wait", "10 seconds, watch it turn"], ["Governor", "Let it take over at low RPM"],
            ["Mixture", "Auto rich"], ["Engine", "Warm up slowly"], ["Throttle and propeller", "Set"]]],
        ["overspeed", "Propeller overspeed", "", [
            ["All throttles", "Closed"], ["Airspeed", "Below 139 kt, quickly"], ["Mixture, that engine", "Idle cut-off"], ["Propeller, that engine", "Feather"], ["Speed, once the propeller stops", "As needed"],
            ["?", "It keeps turning fast"], ["Passengers", "Move aft of the propellers"], ["Altitude", "Descend, it slows down lower"]]],
        ["sync", "Propellers out of step", "", [
            ["?", "One propeller is out of step"], ["Resynchronizing button", "Push"], ["Its propeller switch, if needed", "Bring it back in step"], ["Synchronizer, if it drifts again", "Other inboard engine, push button"], ["Synchronizer, if that fails", "Manual, set each one"],
            ["?", "All engines hunt or surge"], ["Synchronizer", "Other inboard engine"], ["If it continues", "Manual"]]],
        ["fuelpress", "Low fuel pressure", "Also when an engine stops for lack of fuel.", [
            ["Fuel in that engine's tank", "Check"], ["Throttle", "Retard"], ["Booster pump for that tank", "Low"], ["?", "Crossfeed was in use"], ["Good engine on that side", "Its own tank"], ["!", "Don't use fuel from the failed side."],
            ["?", "Pressure doesn't come back"], [">", "feather"],
            ["?", "Pressure drops to zero with the light on, but the engine runs smoothly"], ["!", "A fuel line may be broken and spraying fuel. Shut the engine down at once."], [">", "feather"],
            ["?", "Pressure reads wrong, but there is no light and fuel flow is normal"], ["-", "It is probably only the gauge."]]],
        ["surge", "Engine surging", "Fuel pressure and flow swing up and down.", [
            ["Booster pump", "Low"], ["-", "This clears vapor in the fuel line."], ["?", "It still surges"], ["Mixture", "Auto rich"], ["Carburetor heat", "On for a few minutes"], ["Carburetor temperature", "Back to normal"]]],
        ["carbice", "Carburetor icing", "Manifold pressure and fuel flow drop for no reason.", [
            ["Carburetor heat", "On for a short time"], ["-", "Manifold pressure drops more at first. A slow rise after that means ice is melting."], ["?", "It was ice"], ["Carburetor heat", "Leave on until clear of icing"], ["Manifold pressure and temperatures", "Watch closely"], ["Carburetor temperature, when clear", "Back to normal"], ["?", "Heat doesn't remove it"], ["Carburetor alcohol", "On until the engine runs well"]]],
        ["deton", "Detonation or rough engine", "Hot cylinders, too much power, or a bad spark plug.", [
            ["Manifold pressure", "Reduce"], ["RPM", "Increase"], ["Mixture", "Richer"], ["Cowl flaps", "Open as needed"], ["Carburetor air", "Below 15 C in high blower, 40 C in low"], ["!", "Don't add manifold pressure to win back lost power."]]],
        ["oil", "Low oil pressure", "", [
            ["Oil temperature and warning light", "Check"], ["?", "Temperature is normal and the light is off"], ["-", "It is probably only the gauge."], ["?", "The light is on, but temperature is normal"], ["!", "The oil line to the gauge may be broken and pumping oil into the nacelle, which can start a fire."], ["-", "Shutting the engine down removes the danger."], [">", "feather"], ["?", "Pressure falls and temperature rises"], ["-", "The engine may be about to fail."], [">", "feather"]]]]],
    ["Gear, brakes and hydraulics", [
        ["gearlock", "Gear will not lock", "Or will not come down.", [
            ["?", "A main gear is down, but not locked"], ["Gear lever", "Neutral for a moment"], ["Auxiliary hydraulic pump", "On"], ["Gear lever", "Down"], ["-", "If it still isn't locked, land normally and get the nose wheel down quickly."],
            ["?", "The gear will not release"], ["Gear lever", "Down"], ["Auxiliary hydraulic pump", "On, full pressure"], ["-", "The gear falls by its own weight without pressure. Pulling G will not free it."],
            ["?", "The nose gear is down, but not locked"], ["Landing", "Hold the nose wheel off as long as possible"], ["Brakes", "Use little, use the whole runway"],
            ["?", "One main gear will not come down"], ["Gear", "Up again"], [">", "belly"], ["?", "Only the nose gear stays up"], [">", "noseup"]]],
        ["belly", "All gear up landing", "", [["Gear", "All up"], ["Flaps", "Full"], ["-", "If only one main gear fails to come down, retract the others and land this way."]]],
        ["noseup", "Nose gear up landing", "", [
            ["Passengers", "Move aft, balance about 33%"], ["-", "Two people from the middle to the rear move it about 1%. Past 35%, the tail can settle on the ground."], ["Seat belts", "Fastened"], ["Touchdown", "Normal, tail slightly low"], ["Elevator", "Hold the airplane level until it runs out"], ["Fuel selectors, while rolling", "Off"], ["Mixtures", "Idle cut-off"], ["Ignition", "Off"], ["Battery", "Off"], ["Brakes", "As little as possible"],
            ["?", "It stops with the tail on the ground"], ["!", "Keep everyone in their seats until the ground crew supports the airplane."]]],
        ["tire", "Flat tire", "", [
            ["?", "Nose wheel"], ["Passengers", "Move aft, balance 33%"], ["Nose wheel", "Hold off as long as possible"], ["Brakes", "Use little"],
            ["?", "Main gear"], ["Nose wheel", "Down quickly"], ["Direction", "Brake on the good side, steer with the nose wheel"], ["Control column", "Forward"], ["Outboard engine, flat side", "A little power if needed"], ["Taxi", "Slowly"]]],
        ["shimmy", "Nose wheel shimmy", "", [["?", "On takeoff"], ["Nose wheel", "Lift off as soon as possible"], ["?", "On landing"], ["Speed", "Slow down gradually"], ["?", "You know about it before landing"], ["Nose wheel", "Hold off as long as possible"]]],
        ["hyd", "Losing hydraulic fluid", "The quantity gauge is going down.", [
            ["Gear lever", "Neutral"], ["Flap lever", "5 degrees"], ["Windshield wipers", "Off"], ["Brakes", "Off"], ["Bypass valve", "Closed, let pressure build"], ["-", "Too fast means a drop from 3,000 to 2,700 psi in under a minute."], ["Pressure drop", "Check"], ["Gear lever", "Up, check the drop"], ["Flap lever", "Up, check the drop"], ["Gear, below 168 kt", "Down, check the drop"], ["Brakes", "Hold on, check the drop"],
            ["?", "The leak is in the gear-down line"], ["Gear lever", "Neutral at once"], ["Flaps, before landing", "Down first"], ["Gear lever", "Down after the flaps"],
            ["?", "The main fluid is gone"], ["-", "Nose wheel steering will not work."], ["Auxiliary pump selector", "Brake system, forward"], ["Auxiliary pump, just before touchdown", "Hold on"], ["-", "There is enough for full flaps and normal braking."], [">", "airbrake", "No brake pressure"],
            ["?", "Pressure or temperature is too high"], ["Bypass valve", "Open until you need hydraulics"]]],
        ["airbrake", "Stop with the air brakes", "No hydraulic pressure for the brakes.", [["Nose wheel", "On the ground first"], ["Speed", "Let it roll and slow down"], ["Air brakes", "Slowly, on and off, then more"], ["!", "Don't apply them suddenly, or before the nose wheel is down."]]]]],
    ["Flight and landing", [
        ["descent", "Emergency descent", "", [["=", "down"]]],
        ["ga4", "Go-around, four engines", "", [["Power", "Takeoff"], ["Airspeed", "Best climb"], ["Gear", "Up"], ["Flaps", "20 degrees"], ["Airspeed", "139 kt"], ["Then", "As a normal takeoff"]]],
        ["ga3", "Go-around, three engines", "", [["Power", "Takeoff"], ["Airspeed", "Best climb"], ["Gear", "Up"], ["Flaps, at the same time", "20 degrees"], ["Airspeed", "139 kt"], ["!", "Stay above the minimum engine-out control speed."]]],
        ["dump", "Dump fuel", "To get down to landing weight.", [
            ["Attitude", "Level"], ["Airspeed", "191 kt or less"], ["Gear and flaps", "Up"], ["Fuel quantity", "Check"], ["Dump handles, under the floor plate", "Fully aft, note the time"], ["-", "Dumping everything takes about 6 to 7 minutes, and leaves fuel for about 45 minutes at 75% power."],
            ["When done, dump handles", "Forward to drain"], ["Wait", "5 minutes"], ["Chutes, from the aft cabin", "Check no fuel runs out"], ["Dump handles", "Closed, fully forward"]]],
        ["ditch", "Ditching", "", [
            ["Cabin and airfoil heaters", "Off"], ["Cabin superchargers", "Declutch"], ["Cabin pressure relief valve", "Open"], ["Relief valve, when pressure is gone", "Closed"], ["Loose items", "Secured"], ["Doors and windows", "Closed and latched"], ["Life rafts", "Out, and secured"], ["Extra fuel", "Dump, then close and retract"], ["Passengers", "Belts on, heads down, braced"],
            ["Gear", "Up"], ["Flaps", "Full"], ["-", "Ditch while you still have power."], ["Direction, calm sea", "Into the wind"], ["Direction, heavy sea", "Along the swells, on the back of one"], ["Approach", "Flat, power on, just above the stall"], ["Nose at touchdown", "5 to 10 degrees up"], ["!", "Never stall it in from a steep approach. Stay braced for a second, harder impact."],
            ["?", "Both engines are out on one side"], ["Power", "Only the good inboard engine"], ["?", "Any engine is out"], ["Airspeed", "Well above the stall until the flare"], ["?", "After it stops"], ["Lights", "Leave on"], ["Everyone", "Out into the rafts"]]]]],
    ["Electrical and autopilot", [
        ["genout", "Generator shows no load", "One ammeter reads zero, the others are normal.", [
            ["Its voltage", "Check, about 28"], ["Generator switch", "Off, watch the other ammeters"], ["?", "The other ammeters go up"], ["-", "Only the ammeter has failed."], ["Generator switch", "On, leave it on"],
            ["?", "Its voltage is zero"], ["Field circuit breaker", "Reset once"], ["If it trips again", "Leave it out, generator off"], ["Reverse-current breaker, junction box", "Check"], ["If it shows orange", "Generator off, use three"]]],
        ["genhigh", "Generator voltage too high", "One ammeter at full scale, others at zero, lights too bright.", [["Generator with the high reading", "Off"], ["Its field circuit breaker", "Out"], ["-", "It can't be repaired in flight."]]],
        ["inv", "Inverter failure", "The inverter light is on.", [["Inverter", "Other one"], ["-", "With one generator out, use only one inverter for takeoff and landing."]]],
        ["cb", "Circuit breaker out", "", [["Circuit breaker", "Reset once"], ["?", "It opens again"], ["Circuit", "Leave it off"], ["!", "Hold a breaker in only for a booster pump or feathering, and only if safety depends on it. It can start a fire."]]],
        ["vreg", "Voltage regulator too hot", "The red light on the overhead panel is on.", [["Auxiliary blower", "On at once"], ["?", "The light stays on for a few minutes"], ["Regulator compartment door", "Open and look"], ["If there is little air", "Leave the door open"], ["-", "Don't adjust the regulators in flight."]]],
        ["ap", "Autopilot problems", "", [
            ["?", "It will not turn on"], ["Turn knob", "In the detent"], ["Servo levers", "Off, down"], ["AC voltage", "Check, use the other inverter if low"], ["AC power", "On for 2 minutes first"], ["Release buttons on the wheels", "Out, not stuck"], ["Autopilot breakers and fuse", "Check"],
            ["?", "It turns itself off"], ["AC and DC power", "Check"], ["Turn knob, before engaging", "In the detent"], ["Autopilot breakers and fuse", "Check"],
            ["?", "Altitude control will not stay on"], ["Servo levers and pilot switch", "On first"], ["-", "The pitch knob does nothing while altitude control is on."],
            ["?", "It will not let go"], ["Servo levers", "Fully down, off"]]]]],
    ["Cabin and heating", [
        ["press", "Pressure control failure", "", [["Manual control door, supercharging panel", "Open, leave it open"], ["Cabin altitude buttons", "Press as needed"], ["-", "Closing the door goes back to automatic."], ["?", "The buttons don't work"], ["Cabin pressure relief valve", "Use it to control the pressure"]]],
        ["diff", "Cabin pressure too high", "The difference is above 4.2 psi.", [["Manual control door", "Open"], ["Altitude increase button", "Push"], ["?", "It stays high"], ["Cabin pressure relief valve", "Open as needed"], ["Cabin pressure breakers", "Check set"]]],
        ["super", "Cabin supercharger trouble", "", [
            ["?", "Oil pressure drops suddenly below 35 psi"], ["Supercharger", "Declutch"], ["?", "Oil pressure drops slowly and it gets hot"], ["Cooling turbine", "Off"], ["If pressure doesn't rise", "Declutch"], ["?", "No airflow, pressure and temperature normal"], ["Supercharger", "Declutch"],
            ["?", "Airflow jumps wildly"], ["Cooling turbine", "Off"], ["Engine RPM", "Up a lot, then back"], ["If it continues", "Declutch"], ["?", "Airflow swings regularly"], ["Cooling turbine", "Off"], ["-", "Declutch only if the oil is too hot or its pressure is low."], ["?", "Airflow stays high at lower RPM"], ["Cooling turbine", "Off"], ["?", "Airflow follows RPM and doesn't settle"], ["Supercharger", "Declutch"]]],
        ["heathot", "Cabin heater too hot", "Above 150 C.", [["Cabin heater master", "Off"], ["-", "It should cool down at once."], ["?", "You want it back"], ["Heater fuel system", "Other system"], ["Cabin heater master", "On"], ["Windshield heat", "35 to 0 vinyl warming"], ["Heater temperature", "Watch"], ["?", "Only the cabin is too hot"], ["Temperature control", "Lower"], ["Cabin attendant's panel, if needed", "Decrease, wait 10 minutes"]]],
        ["heatcold", "Cabin heater gives no heat", "", [
            ["Cabin heater breakers", "Check set"], ["?", "Fuel pressure shows, but no heat"], ["Heater", "Off 30 seconds, then on"], ["Heater, if still cold", "Off 30 seconds, other ignition, on"], ["Heater, if still cold", "Off 30 seconds, other fuel system, on"],
            ["?", "No fuel pressure and no heat"], ["Fuel in main tank 2", "Check"], ["Heater fuel system", "Other system"], ["If still cold", "Crossfeed"], ["If still cold, automatic bypass", "On"]]],
        ["antihot", "Airfoil heater too hot", "", [["Airfoil heater master", "Off"], ["?", "You need it"], ["Its fuel system", "Other system"], ["Airfoil heater master", "On, watch the temperature"], ["?", "It gets too hot again"], ["Airfoil heater master", "Off"], ["De-icer switch, if you must have it", "On and off by hand"], ["-", "Limits: 150 C, 185 C or 210 C, depending on the thermostats fitted."]]],
        ["anticold", "Airfoil heater gives no heat", "", [
            ["?", "Temperature shows, but no fuel pressure"], ["-", "Only the gauge has failed. Do nothing."], ["?", "Fuel pressure shows, but no heat"], ["Heater", "Off 30 seconds, then on"], ["Heater, if still cold", "Off 30 seconds, other ignition, on"], ["Heater, if still cold", "Off 30 seconds, other fuel system, on"],
            ["?", "One heater shows nothing"], ["Its fuel system", "Other system"], ["?", "All heaters show nothing"], ["Airfoil heater breakers", "Check set"], ["Inverter", "Check 26 volts"], ["Fuel in main tank 3", "Check"], ["Airfoil heater fuel system", "Crossfeed"], ["If still nothing", "Master off, fuel system normal"],
            ["?", "One wing heater is bad"], ["Wing heater breaker", "Out, the tail stays on"], ["?", "The tail heater is bad"], ["Tail heater breaker", "Out, the wings stay on"]]],
        ["windice", "Ice stays on the windshield", "After 10 to 15 minutes of anti-ice.", [["Passenger cold air outlets", "Close, 20 open at most"]]],
        ["blower", "Heater ground blowers", "On the ground only.", [["Cabin blower", "Needs ground power, or engines 2 and 3 above 1,000 RPM"], ["Airfoil blowers", "Need engines 2 and 4 above 1,000 RPM"], ["Their generators", "On"], ["Ground blower breakers", "Check set"]]]]]
];
const DC6_NNDOWN = [["Throttles", "Closed"], ["Descend, gear and flaps up", "Never-exceed speed, 260 kt at most"], ["-", "If you can't, descend as fast as the gear and flap speed limits allow, at 135 kt or more. If you must stay level, keep maximum cruise speed."]];
