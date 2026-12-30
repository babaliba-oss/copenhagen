import './cache-bust.js';
import {still} from './still-matrices.js';
const hypot=(x,y,z=0)=>Math.sqrt(x*x+y*y+z*z); // not Math.hypot: in optimised code it allocated ~80 bytes a call (its arguments boxed)
import {installBootArt} from './boot-art.js';import {expandCity} from './city-pack.js';import {createCinematic,pickShots} from './cinematic.js';import {createPerfOverlay} from './perf-overlay.js';import {surfaceTile,setSurfaceBridges,setSettSquares,openWater} from './surface-tiles.js';import {expandMobility,dropWalksThroughBuildings,walksRound,dropLateBridges,trimDeadEndsAtHouses,cutWalksAtKerbs,attachWalkWide,shopSpurs} from './mobility-pack.js';installBootArt();
import './style.css';
import './loading-screen.css';
import './speedometer.css';
import {createSpeedometer} from './speedometer.js';
import {createFpsMeter} from './fps-meter.js';import {linkGlassSky} from './night-windows.js';
import {releaseAfterUpload} from './release-cpu.js';
import {createFramePacer} from './frame-pacer.js';
import {createBigMap} from './copenhagen/big-map.js';
import {createSoundscape} from './copenhagen/soundscape.js';
import {createPeriodLife,createSquareCrowds} from './copenhagen/period-life.js';
import {createShops,ROOM_MARK} from './copenhagen/shops.js';
import {createFences} from './copenhagen/fences.js';
import {createCycleLanes} from './copenhagen/cycle-lanes.js';import {createTreeBeds} from './copenhagen/tree-beds.js';import {createKongensNytorv,noKrinsenTrees,SETT_SQUARES} from './copenhagen/kongens-nytorv.js';import {createNyhavn,nyhavnShips,NYHAVN_SQUARES} from './copenhagen/nyhavn.js';import {strogetSquares} from './copenhagen/stroget.js';import {createGammeltorv,caritasRing} from './copenhagen/gammeltorv.js';
import {createForecourt,forecourtCars,hideBusRoof,FORECOURT_SQUARES} from './copenhagen/banegaardspladsen.js';import {addSettSquares} from './surface-tiles.js';
import {createChristiansborg,slotspladsSquares} from './copenhagen/christiansborg.js';
import {createPalaceFronts,createSquareLanterns} from './copenhagen/christiansborg-fronts.js';
import {createTivoliGate} from './copenhagen/tivoli.js';
import {createMarbleChurch} from './copenhagen/marmorkirken.js';
import {createOstergade} from './copenhagen/ostergade.js';
import {createAmalienborg,hideColonnade,AMALIENBORG_SQUARES} from './copenhagen/amalienborg.js';
import {createMarketHalls,MARKET_HALLS,hideMarketHuts,hallTrees} from './copenhagen/market-halls.js';
import {createIsraelsPlads,hidePladsHouses,takePladsCreek,pladsFolds,pladsDecks,PLADS} from './copenhagen/israels-plads.js';
import {parkLake,lakeLevel,sinkParkLake,parkBridge,createParkBridge,softShore,createLakeBushes} from './copenhagen/orstedsparken.js';
import {createMonuments} from './copenhagen/monuments.js';import {createKultorvet} from './copenhagen/kultorvet.js';
import {sinkModelStubs} from './model-sunk.js';
import {createLoadingScreen} from './loading-screen.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SpatialIndex,RADIUS,pointInPolygon,insidePlayable,setPlayableRadius} from './geo.js';
import {loadExtensionIndex,loadExtension,applyExtensions,mapViewFor,activateExtension,createExtensionStreamer} from './extensions.js';
import {setTramLivery} from './tram-model.js';
import {setBusLivery,setBusBodies} from './bus-renderer.js';
import {selectCity,useCity,pickStart,renameStarts,startUrl,dataUrl,registerCities,CITIES} from './cities.js';
import {createStartPicker,pickerStep} from './start-picker.js';
import {createAdaptiveResolution,createSharpener} from './adaptive-quality.js';
import {createQualityGovernor} from './quality-governor.js';
import {makeCar,driveStep,simulationSteps,settleOnGround,carSamples,PLAYER_MAX_SPEED,displayedSpeedKmh} from './physics.js';
import {startSurfaces,laneStart} from './start-placement.js';
import {boxesOverlap,carBox} from './lane-model.js';
import {loadColouredModels,loadColouredParts,bakeColoured,loadColouredModel,loadPumpkins} from './coloured-models.js';
import {setLadcykelBox} from './player-ride-models.js';
import {setScooterModel} from './parked-micromobility.js';
import {setCarriageModels} from './copenhagen/carriage.js';import {loadArmouredHorse,loadBrougham,loadCoachman,loadOneMesh} from './copenhagen/gait.js';
import {loadVehicleBodies} from './vehicle-bodies.js';
import {currentSeason,createSeasonalDecor,noteDrawnWalls,wantDrawnWalls} from './copenhagen/seasons.js';
import {inWaterPolygons,bounds} from './geo.js';
import {vehicleBodyParts,VEHICLE_SPECS} from './vehicle-models.js';
import {animateVehicle} from './vehicles.js';
import {Mobility,ROAD_EDGE_LISTS,signalGreen} from './mobility.js';
import {createStreetLife} from './street-life.js';
import {buildTileInWorker,materialiseBuilding} from './building-loader.js';
import {addModelParts} from './model-parts.js';
import {SHED,PAVILION,isShed,isColumn,columnGeometry} from './copenhagen/stand-ins.js';
import {createBuildingBatches} from './building-batches.js';
import {attachFacades,applyFacadeHeights,estimateFacades} from './facade-data.js';
import {roofsInWorker,periodRoofMesh,slopeRampart} from './period-roofs.js';
import {LOD as TILE_LOD,tileLevel,applyTileLod,applyMeshLod,applyPartLod,createMergedShells,createShellMask,shellNormals,mergedShellRanges,freezeTileGroup,freezeMesh,applyTreeLod,createStaticShadowCuller} from './tile-lod.js';
import {loadTileImages,aheadPoint,tilePriority,createFrameQueue,createDetailScheduler} from './tile-streaming.js';
import {createSurfaceStreamer} from './surface-streaming.js';
import {createCathedral,createSenateSquare,loadSenateMaterials} from './cathedral.js';
import {USPENSKI,createUspenskiCathedral} from './uspenski-cathedral.js';
import {advanceOcclusion,stableShadowTarget,shadowFrame,compileWhenReady} from './render-stability.js';
import {HARBOUR_START} from './demo-route.js';
import {createLandcover} from './landcover.js';
import {TramSimulation} from './tram-simulation.js';
import {createTramRenderer} from './trams.js';
import {roofFor,simplerRing} from './far-roofs.js';
import {drivingCameraPose,cameraWallStrips,overviewCameraPose,createDriveCameraState,stepDriveCamera,DRIVE_FOV,LOW_RIG,BUS_RIG,withBodies} from './driving-camera.js';
import {createStartOverview,OVERVIEW,groundView,detailServes} from './start-overview.js';
import {CAR_SHADOWS} from './car-shadows.js';
import {surfaceDetailAt,rumbleFor,createRumbleState} from './road-surface.js';
import {createSkyEnvironment} from './environment.js';
import {correctHarbourLanes,olympiaTramOnlySurfaces,harbourCorridor,HARBOUR_CORRIDOR_CARS} from './road-safety.js';
import {inHarbour} from './harbour-layout.js';
import {Cyclists,createCyclistRenderer} from './cyclists.js';
import {ScooterRiders,createScooterRiderRenderer} from './scooter-riders.js';
import {createLocationReadout,describeLocation,useProjection} from './location-readout.js';
import {areaCaption,HELSINKI_AREAS} from './area-caption.js';
import {createMarketStreetSurface,GRANITE_SETTS_GLSL} from './market-street-surface.js';
import {createBusSystem} from './bus-system.js';
import {installTransit} from './extension-transit.js';
import {createSea,removeLegacyWater,splitByCell,settleBridgeDecks} from './sea.js';
import {PoliceSimulation} from './police.js';
import {createPoliceRenderer} from './police-renderer.js';import {setPoliceLettering} from './police-model.js';
import './police-alert.css';
import {cutLowerYard} from './port-yard.js';
import {createMarketLife,marketGullColony,createInstancedPeople,crowdCells,setBakedPeople,setCrowdRoads} from './market-life.js';
import {createCopenhagenGame,raceStartName} from './copenhagen/game.js';
import {SITE,GAME_LINE,shareOut,shareSaid} from './copenhagen/share.js';
import {track,bucket} from './track.js';
import {english,currentLang} from './i18n.js'; // english(el): an element's text as the code wrote it, whatever language shows
import {createCarriage,createCarriageTraffic,COACH_HALF_LENGTH,COACH_HALF_WIDTH} from './copenhagen/carriage.js';
import {createParkedCars} from './copenhagen/parked-cars.js';
import {createRails,onTracks,YARD_REACH} from './copenhagen/rails.js';import {createRailCuttings,levelCuttings,inRing as inCutting} from './copenhagen/rail-cutting.js';import {createRoundTower} from './copenhagen/round-tower.js';import {createArcadeStalls} from './copenhagen/arcade-stalls.js';import {createHojbroPlads} from './copenhagen/hojbro-plads.js';import {createAmagertorv} from './copenhagen/amagertorv.js';import {createHojbroFloor} from './copenhagen/hojbro-floor.js';import {createGammelStrand,onQuaySteps} from './copenhagen/gammel-strand.js';import {createCentralStation} from './copenhagen/central-station.js';
import {createCityHall,terraceRing} from './copenhagen/city-hall.js';import {createRaadhuspladsen,hideSquareHouses,squareWalkRings} from './copenhagen/raadhuspladsen.js';
import {createBoats} from './copenhagen/boats.js';
import {createBoatRideSources} from './boat-rides.js';
import {createHarbourBath} from './copenhagen/harbour-bath.js';
import {createLandmarks,HIDE_1760,cutParts1760,cutFootprints1760,cutRoadWalls1760,STATION_STARTS,STREET_STARTS,START_SPOTS,squares} from './copenhagen/landmarks.js';
import {HIDE_TODAY,operaFootprint} from './copenhagen/opera.js';
import {isRampart,raiseRamparts,drapeRampart,RAMPART_DRAPE} from './ramparts.js';
import {CityCyclists} from './copenhagen/city-cyclists.js';
import {createTrains} from './copenhagen/trains.js';
import {createCafes,clearOfLanes} from './copenhagen/cafes.js';
import {createStalls,stallSkip} from './copenhagen/stalls.js';
import {rangeInstances} from './instance-range.js';
import {hotdogItems} from './copenhagen/street-food.js';
import {createParkGeese} from './copenhagen/park-geese.js';
import {PERIOD as PERSON_PERIOD,PEOPLE_RANGE,personLook,flushPeople,loadDogModel,setDogModel,drawLooseDog} from './person-model.js';import {lookLike,REAL_PEOPLE} from './copenhagen/people-looks.js';import {setShaderWarmer,loadPeopleModels,createSkinnedCrowd,createBakedCrowd,createBakedPeople,createRiggedFigure,defineFigure,bakesPending} from './skinned-people.js';
let roundTowerDoor=null; // the Round Tower's open doorway (copenhagen/round-tower.js): told when the tower's own part of the 3D model lands in detail
let redressPeople=null; // the walkers' and riders' plain figures dressed as their character models, again when the number of characters drawn changes
const TODAY_MIX=[0,0,1,1,1,2,2,3,3,4,4,5,5,6,7,8,9,9,9,9,9,10,10,10,11,11]; // rigged walkers today, by the names' order where they load: casual clothes most, Daniel's cool-man often, his pmariano (glasses, denim shirt) and a woman in a party dress, suits, then now and then a worker in hi-vis or the punk
const PERIOD_MIX=[0,0,0,6,6,6,6,7,7,1,1,2,15,4,5,8,9,10,11,12,13,14]; // 1760: women two times in five (Daniel's Victorian woman most, the merchant's wife, W_Medieval), the men in his 18th-century costumes (the red coat also in brown and green; the blue one is the player's), and sailors: the Royal Navy ship boy and the six of the pirate crew
import {WATER_LEVEL as CPH_WATER,findDryDecks,partsUnderDecks,DRY_DECK} from './quay.js';
import {createBirds,shoreSamples,inWater} from './birds.js';
import {createAngryDrivers} from './angry-drivers.js';
import {createStationKiosk,STATION_KIOSK_RATU} from './station-kiosk.js';
import {ImpactSystem} from './impacts.js';
import {createCrowdReaction} from './crowd-reaction.js';
import {createPlayerCarRenderer} from './player-car-renderer.js';
import {sweptContact} from './contact-geometry.js';
import {PeopleInteraction} from './people-interaction.js';
import {createPeopleInteractionUI} from './people-interaction-ui.js';
import {WorldObjects,solidBox} from './world-objects.js';
import {MarketShop,stallFrame} from './market-shop.js';
import {createMarketShopUI} from './market-shop-ui.js';
import {createMarketShopRenderer} from './market-shop-renderer.js';
import {GullEncounter} from './gull-encounter.js';
import {createBirdFlightClearance} from './bird-flight-clearance.js';
import {gameIsStopped,onGameStop,onGamePark,reportGameError,lossIsRecent} from './game-resilience.js';
import {createSky} from './sky.js';
import {createPostPipeline} from './post.js';
import {safeFlatShading} from './safe-flat.js';
import {createLook,startLook,WEATHER_UNIFORMS} from './weather.js';
import {facadeGrain,FROM_ABOVE as HOUSES_FROM_ABOVE} from './facade-grain.js';
import {createStreetFurniture,combineKnockables} from './street-furniture.js';
import {breakableSigns} from './breakable-signs.js';
import {createParkedMicromobility} from './parked-micromobility.js';
import {Finale} from './finale.js';
import {createRoadblock} from './roadblock.js';
import {createMappedFurniture,bringAshore,placeBenches,datedNow,RACK_BIKE_COLOURS} from './mapped-furniture.js';
import {createCycleMarks} from './cycle-marks.js';
import {createRadio,storedStation,storeStation} from './copenhagen/radio.js';
import {createPlace} from './place-scene.js';
import {createSpeciesTrees,SPECIES_LOD} from './tree-species.js';import {KNOCKABLE_RANGE} from './knockables.js';import {PARKED_REACH} from './copenhagen/parked-cars.js';import {SIGNAL_REACH,LAMP_WIRES,wireEnds} from './mapped-furniture.js';
import {loadTreeModels} from './ez-trees.js';
import {createTreeTrunks} from './tree-trunks.js';
import {PlayerTravel,TRAVEL_MODES,STARTER_VISUALS,shoveRide,SHOVE,travelCollision} from './player-travel.js';
import {createPlayerTravelRenderer,travelCameraPose} from './player-travel-renderer.js';
import {createTravelUI} from './player-travel-ui.js';
import {createGamepad,swapPadLabels,padInUse,keyLabel,PAD_KEYS} from './gamepad.js';
import {createPrompts} from './prompts.js';
import {createMobileControls} from './mobile-controls.js';
import {createStuckWatch} from './stuck.js';
import {createTouchDocks} from './touch-docks.js';
import {createTouchTucks} from './touch-tuck.js';
const touchDocks=createTouchDocks();
const touchTucks=createTouchTucks(); // phones: job/saga and radio cards tuck to the edges (touch-tuck.js)
const stuckWatch=createStuckWatch(),footWatch=createStuckWatch();let stuckHinted=false;
import {updateWorldhoodBrand} from './worldhood-brand.js';
import {installMapillaryAttribution} from './mapillary-attribution.js';
import './worldhood-brand.css';
import earcut from 'earcut';
import {decodeTerrain,setTerrain,hasTerrain,groundAt,groundPose,liftBuildings,footprintBase,flattenWaterBodies,waterAt,raiseDryHollows,levelBanks,sinkShallowWater,raiseBridgeDecks,cutDeckRidges,dryDecks,terrain,seaLevel,isRaisedDeck,groundChecksum,smoothLaneGround,sinkBeds,levelGround,addRaisedDecks,sinkLakeBed} from './terrain.js';
import {drapeGeometry,dropSunkenSurfaces,settleObject,createTerrainGround,drawLakeMap} from './terrain-mesh.js';
import {json,unpack,geometry,pool} from './main-util.js';
import {WATER_MASK,extractPerchedPools,createPoolSheets,buildWaterMask,groundPatches,surfaceShader,pavements1760} from './main-ground.js';
import {fadeOccluders} from './main-occlusion.js';
import {prepareParts,rowGrounds,notchArcades,roomNotches,inNotch,drawnRoadWalls} from './main-parts.js';
import {createStationStructures,inStationBox,bedRings,wellRings,noWalkRings,inBeds,BED_ROUND,BED_FLOOR} from './station.js';
import {laidKerbs} from './kerb-join.js';import {cutPits,setPits,setCuts} from './ground-pits.js';
import {tidyFurniture} from './main-furniture.js';
import {cityDialogs,helpTexts} from './main-page.js';
const impacts=new ImpactSystem();impacts.onVehicleHit=(from,car,a)=>mobility?.knock(a,from,car)??null;
const finale=new Finale({doc:document}); // shared offence log, pursuit pressure, arrest cinematic and BUSTED screen
const locationReadout=createLocationReadout();
const loadingScreen=createLoadingScreen();
const speedometer=createSpeedometer();
let waterfrontLandmarks,palaceLife,cityHallFlag,sea,marketScene,marketLife,universityLife,stationStreetLife,terminalLife,knockables;
let marketShop=null,marketShopRenderer=null; // buying at market stalls on foot (market-shop.js)
const gullEncounter=new GullEncounter();
let safeBirdFlight=null,compassShown=null,compassSvg=null,wasReading=false,forgotAt=0,hiddenAt=-1e9,hiddenList=[];
let cph=null,harbourBath=null,periodLife=null,parkGeese=null,cafeGuests=null,stationPeople=null,shopPeople=null,carriage=null,coaches=null,parkedCars=null,boats=null,boatRides=null /* the moored boats within reach, to take (boat-rides.js) */,landmarks=null,trains=null,detailPeople=[],crowdShare=1,squarePeople=[] /* the crowds on the squares near the player (period-life.js): solid for the car like everyone else */,travel=null,peopleInteraction=null,staticCars=[],trafficCars=[],cameraTransition=null;

const $=id=>document.getElementById(id);
const keys=new Set();
let data,world,car,startPoint,roofIndex,surfaceIndex,aerialIndex,ready=false,started=false,paused=false,mapOpen=false;
let angryDrivers=null,photoMode=false,captureMode=false,captureBadgeTimer=0,highCamera=false,chaseCamera=true,cameraLook=0,mobility,streetLife,tramSim,tramRenderer,cameraHeading=0,cathedralModel,harbour;
const driveCamera=createDriveCameraState();let cameraFov=DRIVE_FOV.min,cameraRoll=0,cameraShake=[0,0,0],shakeWas=0;
// Cobblestone rumble (src/road-surface.js): mapped sett polygons bounce the car body and, at half amplitude, the drive camera.
const roadRumble=createRumbleState();let cameraRumble=[0,0,0],surfaceNow={surface:'off',roughness:0},rumbleNow={bob:0,roll:0,pitch:0,intensity:0};
// Photo-mapped traffic-light heads, for street-life to skip its generic per-approach posts where one already stands.
const mappedSignalNear=f=>{const ls=(f?.lights||[]).filter(l=>l.kind==='traffic-light');if(!ls.length)return null;const g=new Map(),k=(x,z)=>Math.floor(x/10)+','+Math.floor(z/10);for(const l of ls){const key=k(l.x,l.z);if(!g.has(key))g.set(key,[]);g.get(key).push(l);}
 return (x,z)=>{const gx=Math.floor(x/10),gz=Math.floor(z/10);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const l of g.get((gx+i)+','+(gz+j))||[])if(hypot(l.x-x,l.z-z)<9)return true;return false;};};
const blenderModels=()=>city?.id?.startsWith('copenhagen')&&new URLSearchParams(location.search).get('car')!=='classic'; // ?car=classic: the procedural models throughout
let seasonCafes=null,cineRadio=false,cineRadioTimer=0,seasonal=null,vehicleBodies=null,blenderLoads=null,treeTrunks=null,cityModelPromise,surfaceStreamer=null,extensionStreamer=null,switchingStart=false,startVisitVersion=0,places=[],speciesTrees=null;const placeHidden=new Set();
let birds=null,birdColonies=[],crowd=null; // gulls, pigeons, crows and sparrows from the city's map data (birds.js)
let cyclists,cyclistRenderer,npcScooters,npcScooterRenderer,buses,police,policeRenderer,roadblock; // shared riders and police in every city
let distance=0,viewSpan=150,desiredSpan=150,lastTime=0,lastUI=0,lastTile=0,lastToast=0,lastBump=null,toastTimer,areaLabel;
let sound=false,audioContext,oscillator,gain,mobileControls=null,soundscape=null,audioFault=false,radio=null;
let startPicker=null,previewVersion=0,previewing=false,startAfterPreview=false; // the ‹ › starting-point picker on the welcome card
onGameStop(()=>{surfaceStreamer?.dispose();extensionStreamer?.dispose();mobileControls?.release();keys.clear();paused=true;peopleInteraction?.dispose();gullEncounter.reset();birds?.clearEncounter();marketShopRenderer?.dispose();audioContext?.suspend().catch(()=>{});});
const scene=new THREE.Scene();
const cityModel=new THREE.Group(),aerialGroup=new THREE.Group();scene.add(cityModel,aerialGroup);aerialGroup.visible=false;document.body.classList.add('photographic');
scene.background=new THREE.Color('#b9cbd4');scene.fog=new THREE.Fog('#b9cbd4',330,850);
// Optional fixed frame for video capture: ?frame=1:1 (largest box of that aspect that fits the window)
// or ?frame=1080x1080 (exact CSS pixels, capped to the window). The game renders only inside the box,
// centred on black, and the HUD is laid out relative to it, so a "record selected portion" over the
// box gives a clean square/vertical clip. Without the parameter the frame is the whole window.
const frameSpec=new URLSearchParams(location.search).get('frame');
// The game's height follows the real visible height: 100dvh did not grow back when a phone went fullscreen (Daniel's Android: the controls hung off the bottom edge). Measured on every resize, fullscreen change and turn of the phone, again a moment later when the browser's bars have settled.
{const fitApp=()=>{const h=Math.round(window.visualViewport?.height||innerHeight);if(h>0)document.documentElement.style.setProperty('--app-h',h+'px');};const later=()=>{fitApp();setTimeout(fitApp,250);setTimeout(fitApp,800);};fitApp();addEventListener('resize',fitApp);window.visualViewport?.addEventListener('resize',fitApp);document.addEventListener('fullscreenchange',later);addEventListener('orientationchange',later);}
const captureFrame={x:0,y:0,w:innerWidth,h:innerHeight,fixed:!!frameSpec};
function layoutFrame(){
 let w=innerWidth,h=innerHeight;
 if(frameSpec){
  const m=frameSpec.match(/^(\d+(?:\.\d+)?)\s*[:x×]\s*(\d+(?:\.\d+)?)$/i);
  if(m){const a=+m[1],b=+m[2];
   if(/x|×/i.test(frameSpec)){w=Math.min(innerWidth,a);h=Math.min(innerHeight,b);}
   else{const aspect=a/b;if(innerWidth/innerHeight>aspect){h=innerHeight;w=Math.round(h*aspect);}else{w=innerWidth;h=Math.round(w/aspect);}}
  }
 }
 captureFrame.w=Math.max(1,Math.round(w));captureFrame.h=Math.max(1,Math.round(h));captureFrame.x=Math.round((innerWidth-captureFrame.w)/2);captureFrame.y=Math.round((innerHeight-captureFrame.h)/2);
 if(captureFrame.fixed){document.body.classList.add('framed');const st=document.body.style;st.left=captureFrame.x+'px';st.top=captureFrame.y+'px';st.width=captureFrame.w+'px';st.height=captureFrame.h+'px';}
}
layoutFrame();
const CAMERA_NEAR=.25,camera=new THREE.PerspectiveCamera(58,captureFrame.w/captureFrame.h,CAMERA_NEAR,1500);camera.layers.enable(1); // layer 1: mission beams and route ribbons (hidden in ?cinematic)
let readyOpen;const readyGate=new Promise(r=>{readyOpen=r;}); // opens when the welcome card's button does: what the first street does not need loads behind it (two statues, Andersen in Nyhavn, the nisse)
let cphParkBridge=null,cphMonuments=null,cphCastFrom=null; // cphCastFrom: the walkers' models, for the monuments' figures, whichever of the two comes first; Ørstedsparken's footbridge as a raised deck (copenhagen/orstedsparken.js) and the city's monuments (copenhagen/monuments.js)
let inspectionCamera=null,cinematic=null,peopleLoading=false; // peopleLoading: the character models on their way (the trailer waits for them and their bakes)
const CINEMATIC=/[?&]cinematic\b/.test(location.search),FIXED=CINEMATIC?+(new URLSearchParams(location.search).get('fixed'))||0:0;let fixedNow=0,fixedCall=false,frameNow=0,skipRender=false,holdDraw=0;const BACKGROUND=/[?&]bg\b/.test(location.search);const bgDrawOnce=()=>{const h=window.openCityDrive;if(!h?.drawHidden)return false;h.drawHidden=false;return true;}; /* ?bg steps the game in a hidden tab without drawing. A script that wants to see what the car drives past sets openCityDrive.drawHidden: the next hidden step is drawn, once, and the flag is cleared (the script reads the canvas in afterFrame) */let bgCall=false; /* ?bg: the world keeps going while the tab is hidden (30 steps a second from a worker, nothing drawn, no pause), so a test drive is not held up whenever another tab is in front (2026-12-24; the tick is set up after openCityDrive, below) */ /* ?cinematic&fixed=30: a capture script steps each shot frame by frame (1/30 s a frame) at full quality */if(CINEMATIC)try{for(const e of ['h','m'])sessionStorage.setItem('cph-paper-'+e,'1');}catch{} // no newspaper over the trailer
const trafficFrustum=new THREE.Frustum(),trafficProjection=new THREE.Matrix4(),trafficSphere=new THREE.Sphere(new THREE.Vector3(),4);
const trafficInView=(a,r=4)=>{trafficSphere.radius=r;trafficSphere.center.set(a.x,1.5+groundAt(a.x,a.z),a.z);return trafficFrustum.intersectsSphere(trafficSphere);}; // r: how far the thing reaches from its middle (a bus: 9 m; with 4 m a bus's end stood in the picture as it appeared)
const focus=new THREE.Vector3(0,0,85);
// Math.hypot allocates in V8 (it copies its arguments into a fresh array on every call) and the game calls it
// thousands of times a frame: the same result for the one to four arguments it is used with, without the garbage.
{const native=Math.hypot;Math.hypot=function hypot(a,b,c,d){if(d!==undefined)return native(a,b,c,d);if(c!==undefined)return Math.sqrt(a*a+b*b+c*c);if(b!==undefined)return Math.sqrt(a*a+b*b);return a===undefined?0:Math.abs(a);};}
// Diagnostics for one phone's GPU driver at a time: ?off=post,shadows skips the post pipeline / shadow maps, ?hide=<regex>
// keeps every object whose name matches out of the frame (e.g. ?hide=Far city|Terrain).
const OFF=new Set((new URLSearchParams(location.search).get('off')||'').split(',').filter(Boolean)),HIDE=(()=>{try{const h=new URLSearchParams(location.search).get('hide');return h?new RegExp(h,'i'):null;}catch{return null;}})();
const hdrCapable=(()=>{try{const gl=document.createElement('canvas').getContext('webgl2');return !!gl&&!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));}catch{return false;}})(); /* without float targets there is no post pipeline, so the canvas keeps its own MSAA */
const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:OFF.has('post')||!hdrCapable, /* the post pipeline has its own MSAA target: a multisampled canvas too was memory and a resolve a frame for nothing */powerPreference:'high-performance'});
// Instanced batches with nothing in them (no pedestrians on foot near the player, no trams, empty LOD levels:
// ~50 at Nyhavn) still went through program and uniform setup every frame, in the main and shadow passes.
{const direct=renderer.renderBufferDirect;renderer.renderBufferDirect=function(cam,sc,geometry,material,object,group){if(object.isInstancedMesh&&object.count===0)return;return direct.call(this,cam,sc,geometry,material,object,group);};}
{const render=renderer.shadowMap.render;renderer.shadowMap.render=function(lights,sc,cam){ // tile shadow casters (addShadowCasters) exist only for this pass
 if(!this.enabled||(!this.autoUpdate&&!this.needsUpdate))return render.call(this,lights,sc,cam);
 const shown=[];for(const g of loadedTiles.values())if(g.visible&&g.userData.level==='near')for(const c of g.userData.casters||[]){c.visible=true;shown.push(c);}
 try{return render.call(this,lights,sc,cam);}finally{for(const c of shown)c.visible=false;}};}
renderer.debug.checkShaderErrors=!!import.meta.env?.DEV; /* the error check reads every shader's info log, which waits for the compile: a stall each time a new material first draws (boot and play) */
const bootArtEl=document.getElementById('boot-art');let coveredDrawAt=0;
const fpsMeter=createFpsMeter(renderer,()=>`${cpuShown?` · cpu ${cpuShown.toFixed(1)}`:''}${pacer.cap?` · ${Math.round(1000/pacer.cap)} cap`:''} · ×${renderer.getPixelRatio().toFixed(2)} · q${governor?.level??'-'}${renderer.shadowMap.enabled&&sun.castShadow&&!shadowsHeld?' · shadows':''}${post?' · post':''}`);
// The GPU's name (shown on the error screen) and PowerVR (Pixel 10 and others): its driver lost the context while the start-up
// shader warm-up compiled every program at once, so it skips that bulk compile (programs then compile as things first appear).
const gpuName=(()=>{try{const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER));}catch{return '';}})();globalThis.__gpu=gpuName;onGamePark(()=>renderer.forceContextLoss()); /* kept in the browser's back/forward cache: the page gives its graphics memory back (game-resilience.js) */globalThis.__gfx=()=>{try{const m=renderer.info.memory;return `level ${governor.level}, ${m.textures} textures, ${m.geometries} geometries, ${renderer.info.programs?.length||0} programs`;}catch{return '';}}; // what the game held when the graphics went: on the card and in the record (game-resilience.js)
const powerVR=/PowerVR|Imagination/i.test(gpuName);
// After the graphics connection was lost, a phone's starts in the next 30 days run without shadow maps (below), a computer's
// only within ten minutes of the loss (game-resilience.js lossIsRecent); ?quality= overrides.
const gpuLostRecently=(()=>{try{return lossIsRecent(Number(localStorage.getItem('gpu-lost')||0),Date.now(),matchMedia('(pointer:coarse)').matches)&&!new URLSearchParams(location.search).has('quality');}catch{return false;}})();
// iOS (every iPhone browser, Brave included, runs on WebKit) kills a tab that uses too much memory and reloads it, so a start
// that is too heavy for the phone becomes an endless reload loop (iPhone + Brave, Dec 2026). Each start marks itself; the mark is
// cleared after 20 s of play or when the page is left normally. A start that finds a fresh mark (the last one died) runs at the
// lowest settings: no shadow maps and every quality step down, like ?quality=low. ?quality= overrides.
const crashedLastStart=(()=>{try{const q=new URLSearchParams(location.search).has('quality'),t=Number(localStorage.getItem('boot-pending')||0);localStorage.setItem('boot-pending',String(Date.now()));return !q&&Date.now()-t<3*60e3;}catch{return false;}})();
addEventListener('pagehide',()=>{try{localStorage.removeItem('boot-pending');}catch{}});
const lowMemoryStart=gpuLostRecently||crashedLastStart;
const PHONE=matchMedia('(pointer:coarse)').matches,SHARP=/[?&]sharp\b/.test(location.search)||!PHONE&&!/[?&]nosharp\b/.test(location.search) /* computers: on unless ?nosharp (2026-12-24: a 60 Hz screen never shows a frame under 16.7 ms, so the resolution given up in the first heavy seconds never came back: Daniel's Mac sat at x0.75 on a x2 screen at a steady 60 fps) */,maxPixelRatio=Math.min(devicePixelRatio,PHONE&&SHARP?2:1.5) /* ?sharp on a phone: up to x2, a step at a time while the frame rate holds (the sharpener, below) */,resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,1),start:PHONE?1.25:undefined,downCooldown:PHONE?1:1.5,downAfter:PHONE?1.5:0}); /* computers: never below 1 either (x0.75 until 2026-12-25: Daniel's Mac sat there two thirds of a 22 minute drive, a blur on a x2 screen). At x1 the quality steps take over, the soft corner shadows first (governor, below) */ /* phones begin at 1.25 and come down a step a second: at 1.5 Daniel's phone (Android, Brave) drew its first seconds at 20 fps (x1.38 in its ?fps line) */ /* phones: never below 1 (0.75 on a 2.6x screen was a blur) */
const pacer=createFramePacer({enabled:PHONE&&!/[?&]fps60\b/.test(location.search),measure:!PHONE}); /* phones: the fastest even rate the game holds on this screen (60 or 30; on a 120 Hz screen 120, 60, 40 or 30), not a mix of frame lengths (frame-pacer.js) */
// Back from another app or tab, turned on its side, or a menu just closed: the next seconds are the browser's own
// (buffers and textures coming back, a resize, timers that all fire at once), and under the pause card the page is
// drawn through a blur. None of that is the rate the streets run at. Until 2026-12-23 those frames counted: Daniel's
// phone held 60 fps at q7 and x1.25, he switched apps and came back to "29 FPS, 30 cap, x1.00, q8". A quality step
// taken then was also stored for a week. settle(): nothing is counted, and no resolution, rate or quality step is
// taken, until it has passed; the frames before it are forgotten.
let settleUntil=0;const settle=(ms=4000)=>{settleUntil=Math.max(settleUntil,performance.now()+ms);pacer.forgive();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)settle();});addEventListener('pageshow',()=>settle());addEventListener('focus',()=>settle(2500));addEventListener('resize',()=>settle(2500));addEventListener('orientationchange',()=>settle());
// ?sharp: a phone holding its rate with room to spare gets its resolution back, a step at a time (adaptive-quality.js).
// Asked for, not the default: it went live for an hour on 2026-12-16 while the pacer still held Daniel's phone at 40 fps
// for other reasons, and whether a phone's graphics chip has the room is not known until one has shown its gpu time.
const sharpener=createSharpener(resolution,PHONE?{}:{step:.125,giveUpAfter:4}); /* computers: the governor's own step (x1 to x1.5 in four), and a heavy street may cost a scale four times before it is left alone for the visit (each time the next try waits two minutes or more) */
renderer.setPixelRatio(resolution.scale);
if(FIXED){captureMode=true;resolution.lock(1);renderer.setPixelRatio(1);globalThis.__skyClock=()=>frameNow;} /* frame-by-frame capture: full quality at the window's size, clouds on the trailer's clock */
renderer.setSize(captureFrame.w,captureFrame.h);
// Shadow maps lost the context on the Pixel 10's PowerVR driver while the first tiles drew (bisected on the device with
// ?off=): off there, and after any GPU crash (Brave hides the GPU's name, so a crash is how it shows itself there).
renderer.shadowMap.enabled=!(OFF.has('shadows')||powerVR||lowMemoryStart);renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false; // updated from frame(): every frame when fast, every second frame when the frame budget is tight
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;
const hemi=new THREE.HemisphereLight('#e6eef8','#68786f',1.4);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff4e2',2.0);sun.position.set(-160,260,-120);sun.castShadow=renderer.shadowMap.enabled; // a start without shadows (after a crash or a lost graphics context, ?off=shadows): the light casts none from the first frame. It cast them into a map never drawn, every lit program carried the shadow code, and the governor's shadow step, taken mid-game with no map there, switched the casting off and three compiled every program again in that one frame: 59 programs, 2.2 s (the helper on ship 226)
// 400 m box, biased ahead of the car: 2048 texels give 20 cm shadows where the camera looks.
{const n=matchMedia('(pointer:coarse)').matches?1024:renderer.capabilities.maxTextureSize>=4096?4096:2048;sun.shadow.mapSize.set(n,n);if(n>2048)sun.shadow.radius=1.6;} /* a computer: 4096 (2026-12-23: with 2048 over the old 400 m box a texel was 20 cm of street, and every shadow edge lying along the texel grid was a row of scallops half a metre long, "patches of shade"; see SHADOW_HALF below) */ /* phones: a quarter of the shadow memory (the Pixel's driver lost the context over the shadow pass) */Object.assign(sun.shadow.camera,{left:-150,right:150,top:150,bottom:-150,near:1,far:750}); /* 300 m square: fewer casters per frame, sharper shadows */
sun.shadow.bias=-.0002;sun.shadow.normalBias=.3; // was swallowed by the comment above: no bias at all (acne)
scene.add(sun,sun.target);
const sky=createSky({renderer,scene,camera});sky.applyLighting(hemi,sun);linkGlassSky(sky.uniforms); /* the fronts' glass mirrors this sky (night-windows.js) */
// One sky PMREM shared by car paint/glass, chrome and tram glazing; rebuilt only when the sky changes.
const skyEnvironment=createSkyEnvironment(renderer,sky.mesh);
// The edge of the city from above (2026-12-23). The houses stop at the side of the square the city is drawn on, cut
// through streets and blocks, with the bare sky past them: Daniel, of the start view brought to the west side, "looks
// v bad". The last 380 m now fade into that sky: a second sky dome drawn over the finished picture, there only where
// its line of sight meets the ground near or past the edge (uEdge: centre x, z and half the side). The sky's own
// shader and colours, so there is no seam whatever the light. Only from above (edgeHazeFade, set every frame).
const edgeHaze=(()=>{const uniforms={...sky.uniforms,uEdge:{value:new THREE.Vector3(0,0,1e6)},uEdgeFade:{value:1}};
 const material=new THREE.ShaderMaterial({name:'EdgeHaze',uniforms,vertexShader:sky.material.vertexShader,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,transparent:true,
  fragmentShader:sky.material.fragmentShader.replace('varying vec3 vDir;','varying vec3 vDir;uniform vec3 uEdge;uniform float uEdgeFade;').replace('gl_FragColor=vec4(col,1.0);','vec3 ed=normalize(vDir);if(ed.y>-.002)discard;vec2 eq=abs(cameraPosition.xz-ed.xz*(cameraPosition.y/ed.y)-uEdge.xy);float ea=smoothstep(-380.,20.,max(eq.x,eq.y)-uEdge.z)*uEdgeFade;if(ea<.004)discard;gl_FragColor=vec4(col,ea);')});
 const mesh=new THREE.Mesh(sky.mesh.geometry,material);mesh.name='Edge haze';mesh.renderOrder=1e6;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;mesh.raycast=()=>{};mesh.visible=false;
 mesh.onBeforeRender=(_r,_s,cam)=>{const e=cam.matrixWorld.elements;mesh.position.set(e[12],e[13],e[14]);mesh.updateMatrix();mesh.matrixWorld.copy(mesh.matrix);};scene.add(mesh);return mesh;})();
// Post pipeline (AO, bloom, grade) and the time-of-day/weather looks; `look` is attached to the road surface and sea below.
// Half-float targets need EXT_color_buffer_(half_)float: without it the framebuffer is incomplete (no error, a black
// screen), so such GPUs render directly.
const hdrTargets=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
let post=null;if(!OFF.has('post')&&hdrTargets)try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}
// Past the lowest resolution: ambient occlusion, then bloom and a smaller shadow map, then MSAA, then building detail range.
let farCity=null,farCityNow=null; // the far-city skyline group (createFarCity); farCityNow(): build what is left of it at once (the start overview shows all of it)
// How far the flat and the small things are drawn; the governor's last step pulls them in.
// surface: street surfaces (phones 450 m, see trimGround; loaded before a start out to 520 and streamed to 600).
// ground: lawns, lane dashes, rails, kerbs, quay walls and the water's cells on a phone at street level. trees: the species trees' bands.
const REACH={surface:PHONE?450:1000,ground:400,trees:PHONE?{near:60,mid:420,far:800}:{...SPECIES_LOD}};
// Half the side of the sun's shadow box. In play 120 m: building shells cast only within TILE_LOD.shadow (95 m) of
// the player, so the 200 m the box had spread its texels over streets that had no shadow to show. From above (the
// start map, the flight down, the inspection camera) it stays 200 m.
const SHADOW_HALF={drive:120,above:200};
let shadowsHeld=false; // the governor's last step, taken mid-game: the sun's shadow map is left undrawn (below)
// A phone remembers for a week how far down it had to step, and starts there: the stepping itself is the choppy part
// (seconds of slow frames before each step), and it came back on every visit.
const learntLevel=()=>{try{const [level,at]=(localStorage.getItem('quality-level')||'').split('|').map(Number);return Date.now()-at<7*864e5&&level>0&&level<=9?(level===8&&at<Date.UTC(2026,11,23,16)?7:level):0;}catch{return 0;}}; /* the level it learnt, no more: a phone that needed seven steps starts with seven and takes the eighth (2026-12-23) only if it must. An 8 stored in that step's first hours is read as 7: until `settle` (below) a phone took it for coming back from another app */ // 6 was every step there was until 2026-12-15: a phone that needed them all starts with the one added since
// A start the link asked a level for (?quality=) is a test: what the phone steps to from there says nothing about its own
// start, so it is not remembered. (2026-12-22: a ?quality=4 test left a phone that had learnt 7 with 5, and its next
// visits began at a 40 cap until it had stepped down again.)
const QUALITY_ASKED=(q=>q==='low'||q==='high'||(q!==null&&q!==''&&!isNaN(+q)))(new URLSearchParams(location.search).get('quality'));
const rememberLevel=()=>{if(!QUALITY_ASKED)try{localStorage.setItem('quality-level',governor.level+'|'+Date.now());}catch{}};
const governor=createQualityGovernor([
 ()=>{if(post)post.options.ao=false;},
 ()=>{if(post)post.options.bloom=false;sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null;},
 ()=>{if(post?.targets.scene.samples){post.targets.scene.samples=0;post.targets.scene.dispose();}},
 // Last: detailed buildings, building shadows and the far-shell ring pulled in (dense blocks such as Nyhavn
 // and Strøget otherwise stay heavy whatever the resolution). Tiles pick it up on their next LOD pass.
 ()=>{for(const [k,v] of Object.entries({near:170,far:210,detail:130,shadow:70,building:100}))TILE_LOD[k]=Math.min(TILE_LOD[k],v); /* never wider than a phone's own bands */if(farCity)farCity.visible=false;},
 // Phones only get this far: no sun shadows (the whole shadow pass, about 250,000 triangles of a Nyhavn frame, and a shadow lookup per pixel).
 // Mid-game the light keeps its shadow slot: sun.castShadow=false changes every lit material's program, and three compiled
 // them all again in that one frame (45 programs: a freeze of seconds on a phone, just as it was already struggling).
 // Instead the shadow map is no longer drawn (frame()), counts for nothing (intensity 0) and its matrix puts every
 // fragment outside it, so the shader skips its lookups. Only once a shadow map has been drawn, though: taken at the
 // start (?quality=low, a phone's remembered level, a start after a crash) there is none, and a light that casts
 // shadows without one left every lit mesh undrawn: the whole city missing, only the sea (live for four hours on
 // 2026-12-15, for those starts). There the light simply casts none, and no shadow code is compiled.
 ()=>{if(!sun.shadow.map){sun.castShadow=false;return;}shadowsHeld=true;sun.shadow.intensity=0;sun.shadow.matrix.set(0,0,0,2,0,0,0,2,0,0,0,2,0,0,0,1);},
 // Still too slow with all of that gone (2026-12: a phone at the last step was choppy with nothing left to give): the
 // houses keep their detailed fronts, and the tiles their detailed level, only close by. Fewer triangles, draw calls
 // and uploads while driving; the street 100 m ahead is plainer. (Without the fronts altogether a phone frame at
 // Bredgade is 0.98 million triangles in 174 draws against 1.35 million in 190, but the houses are plain boxes with
 // dark rectangles for windows right beside the car: tried on 2026-12-15 and not kept.)
 ()=>{for(const [k,v] of Object.entries({near:75,far:100,detail:75,shadow:50,building:60}))TILE_LOD[k]=Math.min(TILE_LOD[k],v);if(PHONE)PEOPLE_RANGE.scale=.6;}, // and on a phone nobody is drawn past 130 m (person-model.js)
 // And when that is not enough either (2026-12-15, a phone with every step taken: 1.6 million triangles at Kongens Have,
 // 30 fps and less, its processor at 15 ms): the small and the far things come nearer still. Detailed house fronts
 // within 45 m; trees in full within 45 m, their middle crowns to 140 m and nothing past 500; bins, racks, benches
 // and parked bicycles to 0.6 of their range (bicycles 75 m); walkers as far figures from 35 m and none past 100;
 // parked cars to 225 m, signals and the post chunks under them to 210 m; street surfaces to 340 m. About a third of
 // the triangles of a frame beside a park, a quarter in a street.
 ()=>{for(const [k,v] of Object.entries({near:60,far:85,detail:60,shadow:50,building:45}))TILE_LOD[k]=Math.min(TILE_LOD[k],v);
  Object.assign(REACH.trees,{near:Math.min(REACH.trees.near,45),mid:140,far:500});speciesTrees?.refresh();
  KNOCKABLE_RANGE.scale=.6;PARKED_REACH.scale=.7;SIGNAL_REACH.scale=.6;PEOPLE_RANGE.scale=Math.min(PEOPLE_RANGE.scale,.45);PEOPLE_RANGE.detail=.5;REACH.surface=Math.min(REACH.surface,340);REACH.ground=300;},
 // And one more (2026-12-23: Daniel's Pixel with every step taken, 0.9 million triangles in 270 draws at Kongens Nytorv
 // and 30 fps once it drove off; the squares, Holmens Kanal and Strøget are the heaviest places there are). This one is
 // about draw calls and people, which is what is left: six characters instead of eleven (each one is a draw call near
 // and another far) and none past 35 m, which is where the plain figure is its far, cheap one (nearer, the plain
 // figure costs more triangles than the character: tried, 16k to 48k); six in ten of the crowd on a square; parked
 // bicycles, bins and benches
 // to 55 m, parked cars to 175 m, signals and posts to 175 m; no wires over the streets; street surfaces to 280 m.
 ()=>{PEOPLE_RANGE.kinds=6;PEOPLE_RANGE.modelsTo=35;periodLife?.thin?.(.6);crowdShare=.6;KNOCKABLE_RANGE.scale=.45;PARKED_REACH.scale=.55;SIGNAL_REACH.scale=.5;REACH.surface=Math.min(REACH.surface,280);REACH.ground=240;redressPeople?.(); /* six characters now: the plain figures dressed as the ones left */
  Object.assign(REACH.trees,{near:Math.min(REACH.trees.near,30),mid:110,far:400});speciesTrees?.refresh();LAMP_WIRES.on=false;scene.traverse(o=>{if(o.name==='Lamp wires')o.visible=false;});},
],{cpuStep:3,cpuLast:PHONE?7:3,slowMs:PHONE?19:24,holdSeconds:PHONE?2.5:4,settleSeconds:PHONE?2:3}); /* phones: 4.5 s a step, not 7 (a phone that needs every step spent its first 20 s of driving getting there) */ /* phones: a step as soon as 30 fps is not held at the lowest resolution (24 ms, halved by the 30 fps pacer, was 21 fps: a real phone sat between the two, laggy, with nothing given up) */ // CPU-bound (draw calls): the LOD step first
{const q=new URLSearchParams(location.search).get('quality'),n=q==='low'?9:q==='high'?0:q!==null&&q!==''&&!isNaN(+q)?+q:crashedLastStart?9:(matchMedia('(pointer:coarse)').matches?Math.max(5,learntLevel()):0);for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});} // ?quality=low (or 1-3 steps, or high). Phones start five steps down (2026-12-15: no sun shadows and no far skyline either. With them a recent iPhone drew Nyhavn, 2.3M triangles, at 20-30 fps and the lighter streets at 60, and the changes between the two were the choppiness; without them the shadow code is not even compiled). Before that they started without AO, bloom, MSAA and with 1024 shadows: at full desktop quality they spent their first 30-40 s stepping down (resolution first, then one effect every 4-7 s) at a choppy frame rate, just as the player pulled away
let look=null,sagaLookBefore=null; // the look before a night saga (Fire Watch) turned it to night
const ground=new THREE.Mesh(new THREE.PlaneGeometry(11000,11000),groundPatches(new THREE.MeshStandardMaterial({color:'#94988b',roughness:1})));ground.rotation.x=-Math.PI/2;ground.position.y=-.5;ground.receiveShadow=true;cityModel.add(ground);
// Unmapped ground (yards, lots, verges): soft patches of worn grass and gravel instead of one flat grey.
// Copenhagen's harbour reads blue, not Baltic grey: deeper blue body, a little less grey sky, livelier ripples.
function tintSea(s){const u=s?.material?.uniforms;if(!u||!city?.id?.startsWith('copenhagen'))return;u.uDeep.value.set(city.era===1760?'#24566a':'#1c5b80');u.uShore.value.set('#3a5866');u.uReflect.value=.66;u.uRipple.value=1.35;}
const surfaceMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
surfaceShader(surfaceMaterial); // src/main-ground.js
const buildingMaterial=facadeGrain(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}));
look=createLook({scene,sky,hemi,sun,post,surfaces:[surfaceMaterial],getSea:()=>sea,initial:startLook(location.search)}); // a clear afternoon, or ?look=<name> (weather.js); T cycles the others
$('look-label').textContent=look.label;look.onChange((name,label)=>{$('look-label').textContent=label;});$('look-btn').addEventListener('click',()=>{look.cycle();toast(look.label);$('world').focus();});
window.helsinkiLook={set:(name,opts)=>look.set(name,opts),cycle:()=>look.cycle(),get name(){return look.name;},post};
cutLowerYard(ground.material);cutLowerYard(surfaceMaterial);cutPits(ground.material);cutPits(surfaceMaterial); // the stations' stair wells are left out of the ground (src/ground-pits.js)
const loadedTiles=new Map(),loadingTiles=new Map();
let lastMini=0; // phones slide the minimap 16 times a second, not every frame (a canvas repaint and upload each time)
const uploads=createFrameQueue({maxJobs:PHONE?2:5,budgetMs:PHONE?1.5:3}), /* phones: two buildings landing a frame at most (each is several partial buffer uploads) */detailScheduler=createDetailScheduler(2),treeChunks=[],leafGeometries=[],shadowCuller=createStaticShadowCuller(cityModel);
const perfOverlay=/[?&]perf\b/.test(location.search)?createPerfOverlay(renderer,{extra:()=>({q:`loading tiles ${loadingTiles.size}  upload queue ${uploads.size}  at ${car?Math.round(car.x)+","+Math.round(car.z):"-"}`})}):null; // ?perf: stall finder (perf-overlay.js)
const photoTiles=new Map(),photoPromises=new Map();
const tmp=new THREE.Object3D();
const treeFocus={value:new THREE.Vector2(1e5,1e5)};
const treeFade={value:0};
const occlusionRay=new THREE.Raycaster(),playerCars=createPlayerCarRenderer(scene),carGroup=playerCars.group;carGroup.visible=false;carGroup.rotation.order='YXZ'; // heading, then rumble pitch/roll in the car's own frame
const travelRenderer=createPlayerTravelRenderer(scene);
const travelUI=createTravelUI({interact:interactTravel,toggleRun:()=>{if(travel?.mode==='walk')travel.sprint=!travel.sprint;},jump:()=>{if(started&&!paused&&!mapOpen&&!police?.busted)travel?.jump();},focusWorld:()=>$('world').focus()});
const peopleUI=createPeopleInteractionUI({interact:talkToPerson,choose:replyToPerson,toggleVoice:()=>$('sound-btn').click(),focusWorld:()=>$('world').focus()});
const marketUI=createMarketShopUI({action:marketAction,buy:buyAtStall,close:()=>{marketShop?.close();refreshMarketUI();},focusWorld:()=>$('world').focus()});
const marker=new THREE.Mesh(new THREE.RingGeometry(3.3,3.55,48),new THREE.MeshBasicMaterial({color:'#d95e3b',transparent:true,opacity:.5,depthWrite:false}));marker.rotation.x=-Math.PI/2;marker.position.y=.15;scene.add(marker);marker.visible=false;marker.layers.set(1);
const mapCache=document.createElement('canvas');mapCache.width=1800;mapCache.height=1800;
// Map frame in local metres; widened at boot when map extensions are installed.
let mapView={cx:0,cz:0,size:4800,playable:[]},extensions=[],city=null;

function resize(){layoutFrame();renderer.setSize(captureFrame.w,captureFrame.h);camera.aspect=captureFrame.w/captureFrame.h;camera.updateProjectionMatrix();updateCaptureBadge();}
window.addEventListener('resize',resize);resize();
// Capture status badge: what the recorder will get. Sits outside the ?frame box when there is a margin.
function updateCaptureBadge(){
 const b=$('capture-badge');if(!b)return;
 b.hidden=!captureMode;clearTimeout(captureBadgeTimer);if(!captureMode)return;
 // Inside the recorded area (no ?frame margin to put it in) the badge would end up in the clip:
 // show it for a few seconds after V, like the toast, then hide. In the margin it can stay.
 const inMargin=captureFrame.fixed&&(captureFrame.x>=160||captureFrame.y>=40);
 if(!inMargin)captureBadgeTimer=setTimeout(()=>{b.hidden=true;},4000);
 const pr=renderer.getPixelRatio(),w=Math.round(captureFrame.w*pr),h=Math.round(captureFrame.h*pr);
 b.textContent=`CAPTURE · ${w}×${h} px · full resolution · shake off · H hides HUD · V exits`;
 b.style.left='16px';b.style.bottom='16px';b.style.maxWidth='';b.style.whiteSpace='nowrap';
 if(captureFrame.fixed){if(captureFrame.x>=160){b.style.left='-'+(captureFrame.x-16)+'px';b.style.maxWidth=(captureFrame.x-32)+'px';b.style.whiteSpace='normal';}else if(captureFrame.y>=40)b.style.bottom='-'+(captureFrame.y-8)+'px';}
}
// At the playable edge, invite the player to build the next streets (at most every 2 minutes).
let edgeInviteAt=-Infinity;
function showEdgeInvite(){const now=performance.now(),el=$('edge-invite');if(now-edgeInviteAt<120000){toast('That’s the edge of the map. Turn back and keep exploring.');return;}edgeInviteAt=now;el.hidden=false;clearTimeout(el.timer);el.timer=setTimeout(()=>{el.hidden=true;},12000);}
$('edge-invite').querySelector('button').addEventListener('click',()=>{$('edge-invite').hidden=true;});
function toast(message,{important=false,ms=0}={}){const el=$('toast');if(!important&&el.classList.contains('important')&&el.classList.contains('visible'))return;el.textContent=message;el.classList.toggle('important',important);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),ms||(important?5000:2800));}
// The start-up's long stretches of building (terrain, sea, furniture, traffic) ran as one task of several seconds: the bar
// stood still and a tap on the page waited for it. boot() lets the page breathe between them. A message, not a
// timer: timers in a background tab wait a second each.
const breathe=()=>{coveredDrawAt=performance.now(); /* no drawing of the half-built city behind the title picture in these gaps (the frame loop draws it at most every 400 ms): as before, it is drawn while start-up waits on a download */return globalThis.scheduler?.yield?scheduler.yield():new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r();};c.port2.postMessage(0);});};
function progress(n,message){globalThis.__bootStage=`${message} (${n}%)`;if(gameIsStopped())throw new Error('Startup stopped after a game failure');loadingScreen.progress(n,message);}

function createCar(){
 const g=new THREE.Group();
 const paint=new THREE.MeshStandardMaterial({color:'#e7653d',roughness:.42,metalness:.18});
 const glass=new THREE.MeshStandardMaterial({color:'#364c51',roughness:.16,metalness:.3});
 const black=new THREE.MeshStandardMaterial({color:'#26332f',roughness:.95});
 const silver=new THREE.MeshStandardMaterial({color:'#d6d4c6',roughness:.4,metalness:.6});
 function box(w,h,d,mat,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;}
 box(1.92,.59,4.5,paint,0,.73,0);box(1.8,.15,4.34,paint,0,1.07,0);
 box(1.62,.54,2.12,glass,0,1.35,.15);box(1.67,.13,1.48,paint,0,1.66,.3);
 box(1.74,.1,1.22,paint,0,1.09,-1.4);box(1.79,.12,.74,paint,0,1.1,1.79);
 box(1.84,.12,.12,silver,0,.66,-2.28);box(1.84,.12,.12,silver,0,.66,2.28);
 const head=new THREE.MeshStandardMaterial({color:'#fff9d9',emissive:'#fff1c5',emissiveIntensity:.5});
 const tail=new THREE.MeshStandardMaterial({color:'#b32817',emissive:'#be3018',emissiveIntensity:.3});
 for(const x of [-.64,.64]){box(.37,.22,.08,head,x,.88,-2.3);box(.4,.18,.08,tail,x,.9,2.3);}
 for(const x of [-.98,.98])for(const z of [-1.4,1.4]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.23,12),black);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.4,z);wheel.castShadow=true;g.add(wheel);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.24,10),silver);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
 }
 box(.15,.13,.3,paint,-1.04,1.24,-.59);box(.15,.13,.3,paint,1.04,1.24,-.59);
 return g;
}
let railsLoading=null;
async function createTrees(trees=data.trees){
 {const rd=railsLoading&&await railsLoading;if(rd?.tracks?.length){const rail=onTracks(rd),yard=onTracks(rd,YARD_REACH),before=trees.length;trees=trees.filter(t=>!t.fill||!(t.fill===2?yard:rail)(t.p[0],t.p[1]));if(before-trees.length)console.info(`Trees: ${before-trees.length} generated ones on railway land not planted`);}}
 {const before=trees.length;if(data.cuttings?.length)trees=trees.filter(t=>!data.cuttings.some(c=>inCutting(c.ring,t.p[0],t.p[1])));if(before-trees.length)console.info(`Trees: ${before-trees.length} down in a railway cutting not planted`);} // three stood on the ballast north of the Central Station (27 Dec 2026)
 // Every drawn tree gets a solid trunk (src/tree-trunks.js); register points on a traffic lane's carriageway are dropped.
 // Cities other than Helsinki: none standing in a carriageway or a house. Dropped before the trunks are made: filtered after,
 // 230 undrawn trees in Copenhagen's carriageways kept solid trunks (Daniel: blocked by something invisible at Rådhuspladsen).
 if(city.scenery!=='helsinki'){const before=trees.length,indoor=city.id==='copenhagen'?new Set((await json(dataUrl('indoor-trees.json')).catch(()=>[])).map(p=>p.join())):null /* register trees inside the model's drawn houses (scripts/indoor-items.mjs): trunks through roofs */;trees=trees.filter(t=>{const [x,z]=t.p;if(world.buildings.at(x,z)||indoor?.has(t.p.map(v=>+v.toFixed(2)).join()))return false;if(world.pavement?.at(x,z))return true;return ![[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]].every(([a,b])=>world.roads.at(x+a,z+b));});if(before-trees.length)console.info(`Trees: ${before-trees.length} in carriageways or houses dropped`);}
 await breathe();
 if(treeTrunks){const t=treeTrunks.build(trees,world);trees=t.draw;world.objects.add(t.obstacles);}
 if(data.treeBeds?.beds?.length&&!cityModel.getObjectByName('Tree beds')){const tb=createTreeBeds(data.treeBeds,{groundAt,trees});cityModel.add(tb.group);console.info('Tree beds',tb.count.drawn,'of',tb.count.beds,'in',tb.count.cells,'cells');} // the trees on the carriageway stand in kerbed beds (copenhagen/tree-beds.js)
 // Cities other than Helsinki: every registered tree gets its species' shape (src/tree-species.js).
 await breathe();
 if(city.scenery!=='helsinki'){const bare=cityModel.getObjectByName('Terrain ground')?.userData.heightAt,lawns=bare&&new SpatialIndex((data.parks||[]).filter(p=>/Nurmikko|Kenttä/.test(p.kind)&&p.rings?.[0]?.length>3)); /* off the paving a trunk stands on the ground drawn there (bare ground sits under the field, lawns 22 cm down): on the field, trees by the quays floated */
   const ground=(x,z)=>{const g=groundAt(x,z);if(!bare||world.roads.at(x,z)||world.pavement?.at(x,z))return g;const b=bare(x,z);return b==null?g:Math.min(g,lawns.at(x,z)?Math.max(b,g-.22):b);};
   const phone=matchMedia('(pointer:coarse)').matches;speciesTrees=createSpeciesTrees(trees,{lod:REACH.trees /* phones: full crowns to 60 m, middle ones to 420, the far ones to 800 */,thin:phone?{}:null /* phones: dense park and churchyard plantings thinned beyond 60 m, mid crowns from 30 m (tree-species.js THIN) */,detailed:true,models:blenderLoads?.trees?await blenderLoads.trees:null,ground});cityModel.add(speciesTrees.group);speciesTrees.update(focus);return;}
 const {createRouteTrees,detailedTreeArea,detailedTreeCell}=await import('./route-trees.js');
 const detailed=createRouteTrees(trees.filter(t=>detailedTreeArea(t)&&!world.buildings.at(...t.p)));cityModel.add(detailed);harbour.group.userData.detailedTrees=detailed.userData;
 // Detailed trees get blob proxies in cells matching createRouteTrees' buckets (detailedTreeCell); applyTreeLod swaps them by distance.
 const chunks=new Map();for(const t of trees){if(world.buildings.at(...t.p))continue;const key=detailedTreeArea(t)?detailedTreeCell(...t.p):`${Math.floor(t.p[0]/250)},${Math.floor(t.p[1]/250)}`;if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(t);}
 const trunkGeometry=new THREE.CylinderGeometry(.21,.32,3.2,7);if(!leafGeometries.length)leafGeometries.push(new THREE.IcosahedronGeometry(1,0),new THREE.IcosahedronGeometry(1,1),new THREE.IcosahedronGeometry(1,2));const leafGeometry=leafGeometries[2];
 const trunkMaterial=new THREE.MeshStandardMaterial({color:'#817f68'}),leafMaterial=new THREE.MeshStandardMaterial({roughness:1,alphaHash:true});
 leafMaterial.onBeforeCompile=shader=>{shader.uniforms.playerPosition=treeFocus;shader.uniforms.treeFade=treeFade;shader.vertexShader='varying vec3 vTree;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvTree=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;');shader.fragmentShader='uniform float treeFade;uniform vec2 playerPosition;varying vec3 vTree;\n'+shader.fragmentShader.replace('#include <alphahash_fragment>','diffuseColor.a*=mix(1.0,mix(0.18,1.0,smoothstep(5.0,10.0,distance(vTree.xz,playerPosition))),treeFade);\n#include <alphahash_fragment>');};
 const colours=['#748d5c','#859d66','#93a871','#9caa72','#6f8c62'];
 for(const [key,trees] of chunks){
 const trunk=new THREE.InstancedMesh(trunkGeometry,trunkMaterial,trees.length);
 const isHarbourTree=t=>t.p[1]>690&&t.p[1]<995&&Math.abs(t.p[0]-(220-Math.max(0,940-t.p[1])*.72))<35;
 const leaf=new THREE.InstancedMesh(leafGeometry,leafMaterial,trees.reduce((n,t)=>n+(isHarbourTree(t)?7:1),0));let leafIndex=0;
 trees.forEach((t,i)=>{
   const x=t.p[0],z=t.p[1];const r=/50|70|90/.test(t.size)?3.6:/10|20/.test(t.size)?2.15:2.9;
   const hero=isHarbourTree(t);
   // Register trees carry a real height (and conifer flag): size the trunk and crown to it.
   if(t.height&&!hero){const h=t.height,k=Math.min(3.4,Math.max(.3,h/8.5));
    tmp.position.set(x,1.6*k,z);tmp.scale.set(Math.sqrt(k),k,Math.sqrt(k));tmp.rotation.set(0,0,0);tmp.updateMatrix();trunk.setMatrixAt(i,tmp.matrix);
    if(t.conifer){tmp.position.set(x,h*.56,z);tmp.scale.set(h*.17,h*.44,h*.17);}else{const crown=Math.max(1.3,h*.3);tmp.position.set(x,h-crown*.95,z);tmp.scale.set(crown,crown*1.12,crown);}
    tmp.rotation.set(0,i*2.4,0);tmp.updateMatrix();leaf.setMatrixAt(leafIndex,tmp.matrix);leaf.setColorAt(leafIndex++,new THREE.Color(t.conifer?['#34503a','#3d5c41','#2f4a35'][i%3]:colours[i%colours.length]));return;}
   tmp.position.set(x,hero?2.9:1.6,z);tmp.scale.set(hero?1.7:1,hero?1.8:1,hero?1.7:1);tmp.rotation.set(0,0,0);tmp.updateMatrix();trunk.setMatrixAt(i,tmp.matrix);
   for(let j=0;j<(hero?7:1);j++){
    const angle=j*2.399+i*.7,spread=hero&&j?2.4:0,size=hero?(j?2.35:3.25):r;
    tmp.position.set(x+Math.sin(angle)*spread,hero?(j?7.4+(j%3)*1.05:8.5):4.6+r*.3,z+Math.cos(angle)*spread);tmp.scale.set(size,size*(hero?1:1.15),size);tmp.rotation.set(0,i*2.4+j,0);tmp.updateMatrix();leaf.setMatrixAt(leafIndex,tmp.matrix);leaf.setColorAt(leafIndex++,new THREE.Color(hero?['#49663b','#567243','#607c47','#4e6e3b'][j%4]:colours[i%colours.length]));
   }
 });
 trunk.castShadow=true;leaf.castShadow=true;leaf.receiveShadow=true;cityModel.add(trunk,leaf);
 const box=new THREE.Box3();for(const t of trees)box.expandByPoint(new THREE.Vector3(t.p[0],0,t.p[1]));box.max.y=14;box.expandByScalar(6);trunk.userData.shadowLod=leaf.userData.shadowLod=true;treeChunks.push({key,trunk,leaf,box,detailed:key[0]==='d'?{near:[],far:[]}:null});
 }
 const cells=new Map(treeChunks.map(c=>[c.key,c]));
 for(const mesh of detailed.children){mesh.userData.shadowLod=true;cells.get(mesh.userData.cell)?.detailed[mesh.userData.lod==='far'?'far':'near'].push(mesh);}
}
const FALLBACK_WALLS=['#d9b46a','#c9c2b0','#e3d6b8','#a8503a','#d8a77a','#b9c4bd','#e6dfcf','#9c4a36'];
// Footprints the fallback pass never draws (when no model covers them): kept out of collision, they were invisible walls.
const SKYWAY_CLEAR=5,skywayUndersides=new WeakMap(); // metres of headroom under a skyway lifted off the street; the underside drawn once per part, kept off the part (parts go to the building worker: a mesh on one could not be cloned, and the tile failed and reloaded every 20 s)
// The underside of a lifted skyway (the model draws none: from the street you looked up into the box): its mapped outline at the clearance.
function skywayUnderside(p,y){const b=data.buildings.find(b=>b.id===p.id.replace(/^kk-/,''));const ring=b?.rings?.[0];if(!ring||ring.length<3)return null;const pts=ring.map(([x,z])=>new THREE.Vector2(x,z)),tris=THREE.ShapeUtils.triangulateShape(pts,[]),pos=[];for(const t of tris)for(const k of t)pos.push(pts[k].x,y,pts[k].y);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:new THREE.Color(...(p.color||[.7,.7,.7])),roughness:.9,side:THREE.DoubleSide}));m.name='Skyway underside';m.receiveShadow=true;return m;}
let shopStaff=null; // the people behind the shops' counters: they can be talked to (the walking crowd, the characters and Torvehallerne's sellers were the only ones in the list; the helper on ship 236 stood before KAPPEN's and got "Walk a little closer to a passer-by")
const shopRooms=new SpatialIndex([]); // the shops' rooms one can walk into: in one the Follow and High cameras are the walking camera (from 8 m up the picture was the house's roof, the walker under it)
const walkPiers=new SpatialIndex([]); // a covered walk's piers (copenhagen/shops.js), for the walking camera: it stood inside one at the end of Regensen's walk, the whole screen brick (the robot's helper, 28 Dec 2026). Its own index: the shops can be built before the world is
// The season's solids (the Christmas trees, seasons.js): for the car and the walker, for the walking camera, and nobody of the
// squares' crowds stands inside one (they are placed before the trees are).
function seasonSolids(){const o=seasonal?.obstacles;if(!o?.length)return;addSolids(o);walkPiers.add(o);let n=0;for(const p of periodLife?.people||[])if(p.edge!==null&&o.some(t=>Math.hypot(p.x-(t.bbox[0]+t.bbox[2])/2,p.z-(t.bbox[1]+t.bbox[3])/2)<(t.bbox[2]-t.bbox[0])/2+.4)){p.edge=null;p.hidden=true;p.speed=0;n++;}if(n){periodLife.thin?.(1);console.info('Season: people who stood in a Christmas tree left out',n);}}
function addSolids(list){if(world.objects)world.objects.add(list);else(world.pendingSolids||=[]).push(...list);} // a prop that loads before world.objects exists queues its collision (the 1760 cannons threw 'reading add' and were never drawn)
function undrawnFootprint(b){const bb=b.bbox;return b.gone||/^(roof|construction|carport|bridge)$/.test(b.kind||'')||city.era===1760&&(!!bb&&(bb[2]-bb[0])*(bb[3]-bb[1])<60&&!(b.cover>=.5)||isRampart(b)||placeHidden.has('kk-'+b.id)||placeHidden.has(b.id));} /* 1760: a small house the model draws (cover) stays solid (507 kiosks, sheds and booths were drive-through boxes); a building taken out of 1760 (HIDE_1760, GONE) leaves no wall where nothing is drawn (the Gothic Vor Frue drawn instead brings its own outline: landmarks.obstacles) */ /* 1760's ramparts: earthworks in the height field you drive over (ramparts.js), not walls */
function createFallbackBuildings(buildings=data.buildings){
 const geoms=[],modelled=[],columns=[];
 const models=roofIndex.tiles.flatMap(t=>t.parts),ratus=new Set(models.filter(m=>m.ratu>0).map(m=>String(m.ratu))),index=new SpatialIndex(models);
 for(const b of buildings){
  if(b.station)continue; // drawn by station.js as what it is (stations.json): no brick box here, no stand-in house in the far city
  const bb=b.bbox,cx=(bb[0]+bb[2])/2,cz=(bb[1]+bb[3])/2;
  if(data.water&&inWaterPolygons(data.water,cx,cz))continue; // a mapped footprint on the water (houseboat, pontoon): no 15 m box in the canal
  // cover: the share of the footprint under the model's roofs (scripts/fit-colliders.py); data without it: bounding boxes, which
  // counted a footprint as modelled when a big neighbour's box lay over it (an invisible wall where nothing was drawn)
  if(b.cover!==undefined?b.cover>=.5:ratus.has(String(b.ratu))||index.near(cx,cz).some(m=>{const a=m.bbox;return Math.max(0,Math.min(a[2],bb[2])-Math.max(a[0],bb[0]))*Math.max(0,Math.min(a[3],bb[3])-Math.max(a[1],bb[1]))/Math.max(1,(bb[2]-bb[0])*(bb[3]-bb[1]))>.5;})){modelled.push(b);continue;}
  if(undrawnFootprint(b))continue; // canopies, building sites, 1760's modern kiosks: nothing standing to draw (and not solid either: the collision indexes skip them) // today's kiosks, metro shafts and sheds: a windowless brick drum in an 18th-century square
  const shape=new THREE.Shape(b.rings[0].map(p=>new THREE.Vector2(p[0],-p[1])));
  for(const r of b.rings.slice(1))shape.holes.push(new THREE.Path(r.map(p=>new THREE.Vector2(p[0],-p[1]))));
  // OpenStreetMap's 10 m default (and a station's 12 m) stood a 3 m lift shaft or a metro stair up as a slim tower in the street (Nørreport)
  if(city.era!==1760&&isColumn(b)){columns.push(columnGeometry(b,footprintBase(b.rings)));continue;} // a column is no house (copenhagen/stand-ins.js: the Liberty Column stood as a grey house with windows)
  const area=(bb[2]-bb[0])*(bb[3]-bb[1]),small=area<90,pavilion=PAVILION.test(b.kind||''),shed=city.era!==1760&&isShed(b); // shed: a small footprint with no height of its own, low and without windows
  const h=shed?SHED.height:pavilion||area<30?Math.min(b.height>2&&b.height!==10?b.height:3.5,4.5):b.height>2&&!(b.height===10&&area<60)?Math.min(60,b.height):small?3.5:15;
  const seen=city.era!==1760&&b.seen||null,H=seen?.height??(seen?SHED.height:h); // a footprint that was looked at: a wall or a shed of its own height and colours (copenhagen/stand-ins.js seenFootprints)
  const base=.1+footprintBase(b.rings),g=new THREE.ExtrudeGeometry(shape,{depth:H,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,base,0);g.deleteAttribute('uv');
  // Houses without a 3D model: a plausible town-house colour, a darker roof and the shader's storey-and-bay
  // window grid (aRel = height above the base, total height), so they read as buildings, not blank boxes.
  const k=Math.abs(Math.sin(bb[0]*12.9898+bb[1]*78.233)*43758.5453)%1,wall=new THREE.Color(seen?.wall||b.wall||(shed?SHED.walls[Math.floor(k*SHED.walls.length)]:FALLBACK_WALLS[Math.floor(k*FALLBACK_WALLS.length)])),roof=new THREE.Color(seen?.roof||(shed?SHED.roof:small?'#4a4744':'#5a3a30')); // hex strings are already converted to linear
  const pos=g.attributes.position,nor=g.attributes.normal,col=new Float32Array(pos.count*3),rel=new Float32Array(pos.count*2),org=new Int16Array(pos.count*2).fill(Math.round((bb[0]+bb[2])/2)); /* org: the house's centre, where the window grid counts its bays from (facade-grain.js) */
  for(let i=0;i<pos.count;i++){const c=nor.getY(i)>.5?roof:wall;col.set([c.r,c.g,c.b],i*3);rel[i*2]=pos.getY(i)-base;rel[i*2+1]=seen?0:h; /* seen: nothing in it, no storey for the shader's windows */org[i*2+1]=Math.round((bb[1]+bb[3])/2);}
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('aRel',new THREE.BufferAttribute(rel,2));g.setAttribute('aOrg',new THREE.BufferAttribute(org,2));geoms.push(g);
 }
 if(geoms.length){const merged=mergeGeometries(geoms),material=facadeGrain(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}),{windows:true});console.info('Unmodelled houses',geoms.length);
  // from above they stand among the far city's stand-ins and take the same calming: facade-grain.js has it for every house it paints (FROM_ABOVE)
  for(const g of splitByCell(merged,500)){const mesh=new THREE.Mesh(g,material);mesh.name='Unmodelled houses';mesh.castShadow=true;mesh.receiveShadow=true;cityModel.add(mesh);} /* 500 m cells: as one city-wide mesh its 26k triangles were drawn on every street */merged.dispose();geoms.forEach(g=>g.dispose());}
 if(columns.length){const merged=mergeGeometries(columns),mesh=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}));mesh.name='Columns';mesh.castShadow=true;mesh.receiveShadow=true;cityModel.add(mesh);columns.forEach(g=>g.dispose());console.info('Columns drawn as columns',columns.length);}
 createFarCity(modelled);
}
// Beyond the measured tiles (TILE_LOD.visible) the skyline used to stop: the modelled houses get a plain
// extruded stand-in, drawn only past that distance (fragment discard nearer the camera), no shadows, flat
// colours, merged per 800 m chunk. Built a chunk per idle slice after the drive starts. Fog runs further out
// to show it.
if(matchMedia('(pointer:coarse)').matches)for(const [k,v] of Object.entries({near:110,far:140,building:95}))TILE_LOD[k]=Math.min(TILE_LOD[k],v); /* never wider than a governor step already taken: assigned outright, this undid the last step's bands on every phone that starts past it */ /* phones: detailed buildings (windows, reveals) within 95 m, so tiles are detailed only within 110 m (180 m held ~250 MB of detail never shown) */
const FROM_ABOVE='#include <emissivemap_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.25*uAbove);totalEmissiveRadiance+=diffuseColor.rgb*(.2*uAbove);'; // a quarter less colour, and a fifth of it whatever the sun does (a third until the roofs had slopes: it flattened them)
// Windows on a stand-in's walls (aWall: a wall point's height above the street and its wall's height, decimetres; -1 on
// the roof): the same 2.7 m bays and 3.1 m storeys as the plain shells (facade-grain.js), a casing and dark glass, edges
// a screen point soft, gone with distance. From above a wall with windows is a house; a blank one was a box.
const FAR_WINDOWS=`#include <color_fragment>
if(vWall.y>55.){vec3 wn=normalize(cross(dFdx(vFarW),dFdy(vFarW)));
 float up=vWall.x*.1,tall=vWall.y*.1,along=dot(vFarW.xz,normalize(vec2(-wn.z,wn.x)+1e-5));
 vec2 w=vec2(along/2.7,(up-.25)/3.1),wf=fract(w),aa=fwidth(w)*.7+1e-4;float fw=max(fwidth(w.x),fwidth(w.y)),ex=step(1.,up)*step(up,tall-1.),sharp=1.-smoothstep(.1,.4,fw);
 float open=fBox(wf,vec2(.29,.3),vec2(.71,.83),aa)*ex,frame=fBox(wf,vec2(.25,.26),vec2(.75,.87),aa)*ex*(1.-open);
 vec3 c=diffuseColor.rgb;diffuseColor.rgb=mix(mix(c,c*.88,.5*(1.-sharp)*ex),mix(mix(c,c*1.12+.06,frame),vec3(.06,.08,.11),open),sharp);}`;
const FAR_START=TILE_LOD.visible-15,farStart={value:FAR_START},farAbove=HOUSES_FROM_ABOVE,farAt={value:new THREE.Vector2()}; /* farAt: where the stand-ins' hole is centred: the lens in play, the point looked at from above (set each frame) */ /* farAbove: 1 from above, where a roof is the whole house: its colour is calmed and lifted (a flat roof under a low sun was near black, a tiled one blood red) */ // farStart: 0 while the city is seen from above (the start overview): every stand-in is drawn
function createFarCity(buildings){
 if(!buildings.length)return;
 const material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}); // flat: face normals from derivatives, no normal attribute
 // aFar = building centre (x, z) and radius: a building wholly inside FAR_START is dropped in the vertex shader, so
 // the stand-ins near the camera (in view whenever their chunk is) no longer rasterise only to be discarded.
 material.onBeforeCompile=sh=>{sh.uniforms.uFarStart=farStart;sh.uniforms.uAbove=farAbove;sh.uniforms.uFarAt=farAt;
  sh.vertexShader='varying vec3 vFarW;varying vec2 vWall;attribute vec3 aFar;attribute vec2 aWall;uniform float uFarStart;uniform vec2 uFarAt;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvFarW=(modelMatrix*vec4(transformed,1.)).xyz;vWall=aWall;if(distance(aFar.xy,uFarAt)+aFar.z<uFarStart)gl_Position=vec4(0.,0.,2.,1.);');
  sh.fragmentShader='uniform float uFarStart,uAbove;uniform vec2 uFarAt;varying vec3 vFarW;varying vec2 vWall;\nfloat fBox(vec2 f,vec2 lo,vec2 hi,vec2 aa){vec2 a=smoothstep(lo-aa,lo+aa,f)*(1.-smoothstep(hi-aa,hi+aa,f));return a.x*a.y;}\n'+sh.fragmentShader.replace('void main() {','void main() {\nif(distance(vFarW.xz,uFarAt)<uFarStart)discard;')
   .replace('#include <color_fragment>',FAR_WINDOWS).replace('#include <emissivemap_fragment>',FROM_ABOVE);};
 material.customProgramCacheKey=()=>'far-city3';safeFlatShading(material);
 const group=farCity=new THREE.Group();group.name='Far city (beyond the measured tiles)';group.visible=!governor.has(3);cityModel.add(group);
 const C=800,chunks=new Map();for(const b of buildings){const bb=b.bbox,k=Math.floor((bb[0]+bb[2])/2/C)+','+Math.floor((bb[1]+bb[3])/2/C);let l=chunks.get(k);if(!l)chunks.set(k,l=[]);l.push(b);}
 const lists=[...chunks.values()]; // 800 m chunks: ~10 draws for the skyline instead of ~32 with 400 m
 // Walls and roof written straight into typed arrays (the floor is never seen): an 800 m chunk builds in a few ms.
 // ExtrudeGeometry plus a merge took 10-45 ms a chunk, long enough to hitch the drive from an idle callback.
 // Roofs: one brown-grey for every house read as a slab of mud from above (the start overview). Tile reds and slate greys by house, as the city's roofs are; 1760 was tile all over.
 const ROOFS=city.era===1760?['#7a3a2a','#84412e','#6f3526']:['#8c5443','#975d4b','#7e4a3c','#8c5443','#6b6763','#77736d','#625f5b','#827e77'],roofColour=new THREE.Color(),wallColour=new THREE.Color();
 const build=list=>{
  // Indexed: a corner is four points (wall foot, wall head, the roof's eave, the roof's ridge ring), each used by the
  // faces round it. Flat shading takes its normals from the picture itself, so shared points cost nothing; it is a third
  // less memory than the nine loose points a corner there were, roofs included.
  let nv=0,ni=0;for(const b of list){if(b.rings[0]?.length>=4)for(const r of b.rings){nv+=r.length*4;ni+=r.length*15;}}
  if(!nv)return;const P=new Float32Array(nv*3),F=new Int16Array(nv*3),W=new Int16Array(nv*2),Q=new Uint8Array(nv*3),I=new Uint32Array(ni);let v=0,n=0,fx=0,fz=0,fr=0; // F: whole metres, written as such
  const put=(x,y,z,c,up,tall)=>{const o=v*3;P[o]=x;P[o+1]=y;P[o+2]=z;F[o]=fx;F[o+1]=fz;F[o+2]=fr;W[v*2]=up;W[v*2+1]=tall;Q[o]=c.r*255+.5;Q[o+1]=c.g*255+.5;Q[o+2]=c.b*255+.5;return v++;};
  for(const b of list){const bb=b.bbox,cx=(bb[0]+bb[2])/2,cz=(bb[1]+bb[3])/2;if(!b.rings[0]||b.rings[0].length<4)continue;
   fx=Math.round(cx);fz=Math.round(cz);fr=Math.round(hypot(bb[2]-bb[0],bb[3]-bb[1])/2+1);
   // The outline and its courtyards (a yard under 12 m2 is a light well: the lid covers it), each a hair inside the
   // measured walls and without its steps under 0.6 m: no stand-in shows them, and the roof's inward ring trips over them.
   const parts=[];let area=0,outline=0;
   for(let q=0;q<b.rings.length;q++){const ring=b.rings[q];let m=ring.length;if(m>1&&ring[0][0]===ring[m-1][0]&&ring[0][1]===ring[m-1][1])m--;if(m<3){if(!q)break;continue;}
    let flat=new Array(m*2);for(let i=0;i<m;i++){flat[i*2]=cx+(ring[i][0]-cx)*.985;flat[i*2+1]=cz+(ring[i][1]-cz)*.985;}
    ({flat,m}=simplerRing(flat,m));let twice=0,len=0;for(let i=0,j=m-1;i<m;j=i++){twice+=flat[j*2]*flat[i*2+1]-flat[i*2]*flat[j*2+1];len+=hypot(flat[i*2]-flat[j*2],flat[i*2+1]-flat[j*2+1]);}
    if(Math.abs(twice)<1e-6){if(!q)break;continue;}if(q&&Math.abs(twice)<24)continue;
    parts.push({flat,m,s:twice>0?1:-1,hole:q>0});area+=(q?-1:1)*Math.abs(twice)/2;outline+=len;}
   if(!parts.length||area<1)continue;
   const h=Math.max(3,(b.height>2?Math.min(60,b.height):12)-.6),base=footprintBase(b.rings),top=base+h;
   const roof=roofFor(parts,area,outline,h),eave=roof?top-roof.rise:top,tall=Math.round((eave-base)*10);
   const k=Math.abs(Math.sin(bb[0]*12.9898+bb[1]*78.233)*43758.5453)%1,wall=wallColour.set(FALLBACK_WALLS[Math.floor(k*FALLBACK_WALLS.length)]);roofColour.set(ROOFS[Math.floor(Math.abs(Math.sin(bb[2]*39.3468+bb[3]*11.135)*43758.5453)%1*ROOFS.length)]);
   for(const p of parts){const {flat,m}=p,out=p.hole?-p.s:p.s,w0=v; // walls: to the street round the outline, into the yard round a courtyard
    for(let i=0;i<m;i++){put(flat[i*2],base,flat[i*2+1],wall,0,tall);put(flat[i*2],eave,flat[i*2+1],wall,tall,tall);}
    for(let i=0;i<m;i++){const a=w0+2*i,c=w0+2*((i+1)%m);
     if(out>0){I[n++]=a;I[n++]=c+1;I[n++]=c;I[n++]=a;I[n++]=a+1;I[n++]=c+1;}else{I[n++]=a;I[n++]=c;I[n++]=c+1;I[n++]=a;I[n++]=c+1;I[n++]=a+1;}}}
   const eaves=parts.map(p=>{const e0=v;for(let i=0;i<p.m;i++)put(p.flat[i*2],eave,p.flat[i*2+1],roofColour,-1,-1);return e0;}); // the eaves again, in the roof's colour
   const lid=[],yards=[];let lid0=eaves[0];
   if(roof){lid0=v;parts.forEach((p,q)=>{const r=roof.rings[q],r0=v,e0=eaves[q],out=p.hole?-p.s:p.s,m=p.m;if(q)yards.push(lid.length/2);
    for(let i=0;i<m;i++){put(r[i*2],top,r[i*2+1],roofColour,-1,-1);lid.push(r[i*2],r[i*2+1]);}
    for(let i=0;i<m;i++){const j=(i+1)%m,a=e0+i,c=e0+j,d=r0+j,e=r0+i; // a slope: from the eave up to the ridge ring
     if(out>0){I[n++]=a;I[n++]=d;I[n++]=c;I[n++]=a;I[n++]=e;I[n++]=d;}else{I[n++]=a;I[n++]=c;I[n++]=d;I[n++]=a;I[n++]=d;I[n++]=e;}}});}
   else parts.forEach((p,q)=>{if(q)yards.push(lid.length/2);for(let i=0;i<p.m*2;i++)lid.push(p.flat[i]);});
   const tri=earcut(lid,yards.length?yards:undefined);
   for(let t=0;t<tri.length;t+=3){let a=tri[t],c=tri[t+1],d=tri[t+2];const ux=lid[c*2]-lid[a*2],uz=lid[c*2+1]-lid[a*2+1],wx=lid[d*2]-lid[a*2],wz=lid[d*2+1]-lid[a*2+1];if(uz*wx-ux*wz<0){const x=c;c=d;d=x;} // facing up
    I[n++]=lid0+a;I[n++]=lid0+c;I[n++]=lid0+d;}}
  if(!n)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P.slice(0,v*3),3));g.setAttribute('aFar',new THREE.BufferAttribute(F.slice(0,v*3),3)); /* the building's centre and radius to the metre */g.setAttribute('aWall',new THREE.BufferAttribute(W.slice(0,v*2),2));g.setAttribute('color',new THREE.BufferAttribute(Q.slice(0,v*3),3,true));g.setIndex(new THREE.BufferAttribute(I.slice(0,n),1));
  g.computeBoundingSphere();g.computeBoundingBox();const m=new THREE.Mesh(g,material);m.name='Far city chunk';m.matrixAutoUpdate=false;m.updateMatrix();releaseAfterUpload(m);group.add(m);};
 const step=()=>{if(gameIsStopped())return;const t0=performance.now(),share=started?6:30;while(lists.length&&performance.now()-t0<share)build(lists.pop()); /* before the start the title art covers the picture and a long slice hitches nothing: the start overview wants every chunk, and idle callbacks hardly come while the city loads */if(lists.length){if(started)(window.requestIdleCallback||setTimeout)(step,{timeout:200});else setTimeout(step,0);}else console.info('Far city built',group.children.length,'chunks');};
 farCityNow=()=>{while(lists.length)build(lists.pop());};step();
}
// Building materials: keep one already-compiled material of each shader variant alive. Disposing the last
// one released its program, and the next tile of that kind recompiled it on the spot (a long frame, worst on
// Macs where shader compiles are slow).
const pinnedMaterials=new Map();
function disposeMaterial(m){
 if(!m||m.userData?.keep)return;if(Array.isArray(m)){m.forEach(disposeMaterial);return;}
 // pinned per compiled program (the old key missed onBeforeCompile variants: driving back into an area
 // recompiled its shaders, a 100-300 ms stall each)
 const prog=renderer.properties.get(m)?.currentProgram;
 if(prog){const held=pinnedMaterials.get(prog);if(held===m)return;if(!held){pinnedMaterials.set(prog,m);return;}}
 m.dispose();
}
function loadRoof(t,at=focus){
 if(ready&&tileDistance(t,at)>650||loadedTiles.has(t.file))return Promise.resolve();
 if(loadingTiles.has(t.file))return loadingTiles.get(t.file);
 const pending=buildRoof(t,at).finally(()=>loadingTiles.delete(t.file));loadingTiles.set(t.file,pending);return pending;
}
async function buildRoof(t,at){
 const group=new THREE.Group(),textures=new Map();let images;
 try{
  // Atlases decode off the main thread (createImageBitmap); the worker decodes its own copy for pixel sampling.
  const sources=await Promise.allSettled([unpack(dataUrl(`${t.file}`),{timeout:30000}).then(b=>new Float32Array(b)), /* a stalled fetch on a weak connection fails after 30 s and the tile is retried (runTilePass), instead of holding the pass forever */loadTileImages([...new Set(t.parts.map(p=>p.texture).filter(Boolean))],f=>dataUrl(`${f}`))]);
  if(sources[1].status==='fulfilled')images=sources[1].value;const failed=sources.find(s=>s.status==='rejected');if(failed)throw failed.reason;const a=addModelParts(sources[0].value,t,groundAt); /* volumes the model lacks, behind the tile's own vertices (model-parts.js) */
  for(const [file,{bitmap}] of images){const texture=new THREE.Texture(bitmap);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;textures.set(file,texture);}
  const cathedral=t.parts.find(p=>p.ratu===211);if(cathedral&&!cathedralModel){cathedralModel=createCathedral(a,cathedral);cityModel.add(cathedralModel);}
  // Parts that share walls with another part (insets.json): pulled 12 cm inward so the other's walls win
  // the depth test instead of both flickering into two-tone triangles.
  for(const p of t.parts)if(p.inset){const [x0,z0,x1,z1]=p.bbox,cx=(x0+x1)/2,cz=(z0+z1)/2,sx=Math.max(0,1-.24/Math.max(1,x1-x0)),sz=Math.max(0,1-.24/Math.max(1,z1-z0));
   for(let i=p.start;i<p.start+p.count;i++){a[i*5]=cx+(a[i*5]-cx)*sx;a[i*5+2]=cz+(a[i*5+2]-cz)*sz;}}
  if(city.era===1760)for(const p of t.parts)if(!p.embankment&&/^volden$|bastion|skanse/i.test(p.name||''))slopeRampart(a,p); // older terrace data; built earthworks (p.embankment) already slope // earthworks slope (period-roofs.js)
  applyFacadeHeights(a,t.parts);liftBuildings(a,t.parts);sinkModelStubs(a,t.sunk,t.sink); /* low pieces of the model lying on a car lane go under the ground (model-sunk.json, scripts/lane-stubs.mjs: the abutment's top across Langebro's Amager end) */ // terrain cities: each part stands on its lowest ground
  for(const p of t.parts)if(p.leanWalls&&p.street===undefined)p.street=groundAt((p.bbox[0]+p.bbox[2])/2,(p.bbox[1]+p.bbox[3])/2); // a leaning board front's windows stand over the street (building-detail.js LEAN_FRONT)
  for(const p of t.parts)if(p.skyway){const [x0,z0,x1,z1]=p.bbox,y=groundAt((x0+x1)/2,(z0+z1)/2)+SKYWAY_CLEAR;for(let i=p.start;i<p.start+p.count;i++)if(a[i*5+1]<y)a[i*5+1]=y;if(!skywayUndersides.has(p)){const u=skywayUnderside(p,y);skywayUndersides.set(p,u);if(u)cityModel.add(u);}} // skyways: the model's block from the ground up becomes the span over the street (index: p.skyway)
  if(city.era===1760&&hasTerrain())for(const p of t.parts)if(p.embankment&&isRampart(p))drapeRampart(a,p); // the earthworks lie on the field raised under them (ramparts.js)
  // Flat model roofs lying within a metre of the street are plinths and paved decks the city model folds into
  // a block (the Knippelsbro approach): drawn, they sat on the street as a dark slab with a kerb. Collapsed away.
  if(hasTerrain())for(const p of t.parts)for(let v=p.start;v+2<p.start+p.count;v+=3){const o=v*5,y0=a[o+1],y1=a[o+6],y2=a[o+11];if(Math.max(y0,y1,y2)-Math.min(y0,y1,y2)>.8)continue;
   {const cx=(a[o]+a[o+5]+a[o+10])/3,cz=(a[o+2]+a[o+7]+a[o+12])/3,g=groundAt(cx,cz),y=(y0+y1+y2)/3;if(y>g+1.3||y<g-1.5)continue;} // lying near the street (a low annex sunk by the slope)
   for(const k of [5,10]){a[o+k]=a[o];a[o+k+1]=a[o+1];a[o+k+2]=a[o+2];}}
  if(city.era===1760)cutParts1760(a,t.parts); // today's Christiansborg main block collapsed away (the first palace is drawn in landmarks.js)
  const parts=t.parts.filter(p=>![211,212,213,1796,57950,STATION_KIOSK_RATU,USPENSKI.ratu].includes(p.ratu)&&!placeHidden.has(p.id)&&!p.duplicate); // duplicate: a second copy of the same building (building-dedupe.js) // place landmarks and shelters are drawn by place-scene.js
  if(city.id==='copenhagen')noteDrawnWalls(a,parts,t.file); // the drawn walls keep Halloween's pumpkins out of the shopfronts (seasons.js)
  // Far level: one merged shell per atlas. Near level: per-part shells until the worker's details replace them.
  const shells=await shellNormals(a,mergedShellRanges(parts).map(r=>[r.start,r.end])); // off the main thread (15-40 ms a tile)
  const mask=createShellMask(parts.length);const merged=createMergedShells(a,parts,textures,mask,shells?.normals);if(merged.length)group.add(...merged); /* a tile with every part drawn elsewhere (1760 Christiansborg): add() with nothing logged an error */addShadowCasters(group,shells?.positions);
  const addRoofs=roofs=>{if(loadedTiles.get(t.file)!==group)return;const m=periodRoofMesh(roofs,facadeGrain(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}))); // own material: the camera fade sets opacity per mesh
    if(m){Object.assign(m.userData,{shell:true,role:'detail',occlusion:{opacity:1,clearTime:1},box:m.geometry.boundingBox.clone()});freezeMesh(m);applyMeshLod(m,group.userData.level||'near',focus);group.add(m);}};
  if(city.era===1760&&!/[?&]flatroofs/.test(location.search)){const roofParts=parts.filter(p=>!/vold|bastion|batteri|skanse|krudt/i.test(p.name||'')).map(p=>p.noFacade||p.embankment?{...p,noRoof:p.noFacade,noWalls:p.embankment}:p); /* landmarks (noFacade) keep their roofs but get their open cuts walled too; earthworks no walls */
   roofsInWorker(a,roofParts).then(addRoofs);} // flat roofs get period hipped roofs (period-roofs.js), computed in a worker
  else if(city.id==='copenhagen'){const roofParts=parts.filter(p=>p.unmodelled&&!p.noFacade&&!p.texture).map(p=>({...p,noWalls:true}));if(roofParts.length)roofsInWorker(a,roofParts).then(addRoofs);} // outside the 3D model (Frederiksberg, unmodelled.json): OpenStreetMap's flat boxes get the pitched roof the model's blocks have above their eaves
  // Waiting parts keep their own chase-camera fade, written into the mask (see the occlusion pass).
  const waiting=parts.map((p,i)=>({i,id:p.id,start:p.start,count:p.count,occlusion:{opacity:1,clearTime:1},box:new THREE.Box3(new THREE.Vector3(p.bbox[0]-.5,(p.base||0)-.5,p.bbox[1]-.5),new THREE.Vector3(p.bbox[2]+.5,(p.base||0)+p.height+.5,p.bbox[3]+.5))}));
  Object.assign(group.userData,{textures,windows:0,tile:t,mask,waiting,pending:{array:a,parts,images:new Map([...images].map(([f,i])=>[f,i.bytes]))}});
  freezeTileGroup(group);applyTileLod(group,tileLevel(null,tileDistance(t,at)),at);loadedTiles.set(t.file,group);
  // One atlas upload per frame, then the tile itself: twenty tiles landing after a teleport no longer upload in one frame.
  for(const texture of textures.values())uploads.push(()=>{if(loadedTiles.get(t.file)===group)renderer.initTexture(texture);},null,()=>loadedTiles.get(t.file)===group);
  uploads.push(()=>{if(loadedTiles.get(t.file)!==group)return;const add=()=>{if(loadedTiles.get(t.file)===group)cityModel.add(group);};compileBoth(group).then(add,add);},null,()=>loadedTiles.get(t.file)===group); // shaders ready before the tile shows
 }catch(error){
  if(loadedTiles.get(t.file)===group)loadedTiles.delete(t.file);
  cityModel.remove(group);group.children.forEach(m=>{m.geometry.dispose();disposeMaterial(m.material);});textures.forEach(t=>t.dispose());images?.forEach(({bitmap})=>bitmap.close());
  throw new Error(`Building tile ${t.file}: ${error.message||error}`);
 }
}
// Building shadows come from each tile's merged measured shells (one draw per atlas), not from every detailed
// building: 40-90 shadow draws at Nyhavn became a handful. Same walls and roofs, so the same silhouettes, and
// buildings out to the edge of the shadow box now cast too. The casters share the merged shells' geometry and are
// shown only while the shadow map renders (renderer.shadowMap.render below), so they never draw in the main pass.
const SHADOW_CASTER=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});SHADOW_CASTER.userData.keep=true;
function addShadowCasters(group,positions=null){
 const lods=group.children.filter(m=>m.userData.lod),caster=g=>{const c=new THREE.Mesh(g,SHADOW_CASTER);c.name='Tile shadow caster';c.castShadow=true;c.receiveShadow=false;c.visible=false;c.userData.shadowCaster=true;return c;};
 for(const m of lods)m.userData.castByTile=true;
 // One caster per tile from the worker's positions (all atlases together: depth needs nothing else), else one per shell.
 let casters;if(positions?.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.computeBoundingSphere();casters=[caster(g)];}
 else casters=lods.map(m=>caster(m.geometry));
 if(casters.length)group.add(...casters);group.userData.casters=casters;
}
// Worker-detailed buildings land a couple per frame, each replacing its interim shell, so a tile never freezes a frame.
async function detailTile(group){
 // Two overlapping tile passes can both queue the same tile; only the first gets the work.
 const {tile:t,pending,textures}=group.userData;if(!pending)return;group.userData.pending=null;
 // The tile's data went to the worker (transferred): if the worker fails, the tile is dropped and loads again on a
 // later pass (it stayed merged shells for good before).
 let buildings;try{buildings=await buildTileInWorker(pending.array,pending.parts,pending.images,{shellOver:PHONE?60000:0});}catch(e){if(loadedTiles.get(t.file)===group){dropTile(t,group);tileFailedAt.set(t.file,performance.now());}throw e;}
 if(loadedTiles.get(t.file)!==group)return;
 // Nearest buildings land first; each lands on its own (no walk over the whole tile).
 const dist=b=>{const q=b.part.bbox;return hypot((q[0]+q[2])/2-focus.x,(q[1]+q[3])/2-focus.z);};
 const shells=new Map(group.userData.waiting.map(w=>[w.start,w])); // ids repeat within a tile; vertex starts do not
 // The tile's detailed buildings draw as a few batches (building-batches.js): allocated now, filled as buildings land.
 const batches=createBuildingBatches(buildings,textures,b=>shells.get(b.part.start)?.i??-1);batches.parts=[];group.userData.detailed=true; // its fronts are in memory from here on (runTilePass lets such a tile go sooner on a phone)
 if(batches.meshes.length){const tmp=new THREE.Group();tmp.add(...batches.meshes);await compileBatches(tmp,batches.meshes);tmp.remove(...batches.meshes);
  if(loadedTiles.get(t.file)!==group){for(const m of batches.meshes){m.geometry.dispose();disposeMaterial(m.material);}return;}
  for(const m of batches.meshes)freezeMesh(m);batches.setNear(group.userData.level==='near');group.add(...batches.meshes);}
 group.userData.batches=batches;
 for(const b of buildings)uploads.push(()=>{
  if(loadedTiles.get(t.file)!==group)return;
  if(b.shellOnly)return; // too many triangles for a phone (building-worker.js): it stays in the merged shell, and among the waiting parts the camera fades
  const w=shells.get(b.part.start),p=b.part;batches.land(b);
  const part=w?{i:w.i,w,box:new THREE.Box3(new THREE.Vector3(p.bbox[0]-.5,(p.base||0)-.5,p.bbox[1]-.5),new THREE.Vector3(p.bbox[2]+.5,(p.base||0)+p.height+.5,p.bbox[3]+.5)),occlusion:{opacity:1,clearTime:1}}:null;
  // What the batches do not take (shop signs, authored hero fronts) is still its own mesh, sharing the part's state.
  const own=b.meshes.filter(m=>!batches.batched(m)),meshes=own.length?materialiseBuilding({...b,meshes:own},textures):[];
  for(const m of meshes){m.userData.castByTile=true;if(part){m.userData.part=part.i;m.userData.mask=group.userData.mask;m.userData.occlusion=part.occlusion;}freezeMesh(m);applyMeshLod(m,group.userData.level,focus);} // the tile's shadow casters cast for them
  const land=()=>{if(loadedTiles.get(t.file)!==group){for(const m of meshes){m.geometry.dispose();disposeMaterial(m.material);}return;}
   if(part&&roundTowerDoor&&p.id===roundTowerDoor.part)roundTowerDoor.state=part.occlusion; // the tower's doorway shows its inside while this part is drawn in detail: only then is its wall cut out behind the door (round-tower.js)
   if(part){batches.parts.push(part);applyPartLod(batches,part,group.userData.level||'near',focus,group.userData.mask);}
   if(w){w.landed=true;group.userData.waiting=group.userData.waiting.filter(x=>x!==w);}
   if(meshes.length)group.add(...meshes);group.userData.windows+=b.windows;
   for(const m of group.children)if(m.userData.lod)applyMeshLod(m,group.userData.level,focus);};
  // Own meshes compile in the background first (stand-in scene listing only the lights; both fade variants).
  if(!meshes.length){land();return;}
  const tmp=new THREE.Group();tmp.add(...meshes);
  compileBoth(tmp).then(()=>{tmp.remove(...meshes);land();},()=>{tmp.remove(...meshes);land();});
 },()=>dist(b),()=>loadedTiles.get(t.file)===group); // nearest building first, across every tile in the queue
}
const compileSafe=(obj,cam,target=null)=>compileWhenReady(renderer,obj,cam,target,post&&!post.options.bypass?post.targets.scene:null); // renderer.compileAsync, but a tile dropped while its shaders compile no longer stops the game, and for the target the scene is drawn into (render-stability.js)
setShaderWarmer(o=>compileSafe(o,camera,lightScene()).catch(()=>{})); // character models that arrive after the start are compiled before they are drawn (skinned-people.js)
// Detail batches compile before they join the tile: the opaque variant and the dithering one the chase-camera fade
// switches to (building-batches.js), so neither stalls a frame later.
async function compileBatches(obj,meshes){
 await compileSafe(obj,camera,lightScene()).catch(()=>{});
 for(const m of meshes){m.material.userData.dither=true;m.material.needsUpdate=true;}
 try{await compileSafe(obj,camera,lightScene());}catch{}finally{for(const m of meshes){m.material.userData.dither=false;m.material.needsUpdate=true;}}
}
// Draw calls are what costs on Windows (each one goes through ANGLE/D3D11): a busy Nyhavn frame issued
// 1,600 of them, a third for the shadow map. Moving things (traffic, buses, people, cyclists, boats) and
// street furniture no longer draw into the shadow map, and far-city chunks wholly inside the measured tiles
// (where their fragments are all discarded anyway) are skipped. Checked twice a second.
const NO_SHADOW=/traffic fleet|person|cyclist|ladcykel|city b|bus|parked|boat|furniture|bench|bike|bollard|sign plate|junction|lamp|post|tram|scooter|stall|umbrella|cafe|crowd/i;
let trimAt=0,shadowTick=0,preShadow=0,keptPrograms=0,lastCpuMs=0,cpuShown=0; // cpuShown: the game's own time per frame, smoothed, for the ?fps line (next to the frame time it says whether the processor or the graphics chip is the limit)
// Street surfaces stay loaded out to 1-1.7 km, but past ~1 km (two thirds into the fog, behind the buildings from
// street level) a tile no longer earns its draw call: 40+ surface draws at Rådhuspladsen, about half of them out there.
const surfaceMeshes=new Set(),SURFACE_ENSURE=PHONE?520:900; // how far they are drawn: REACH.surface
// Phones, camera at street level: what lies flat on the ground more than 400 m away is not drawn. From four metres up
// the ground past 400 m is five rows of a phone's pixels, yet the lawns, lane dashes, rails, kerbstones, quay walls and
// their shade out there were a third of the 1,900 objects the renderer walked each frame and 70 of its 270 draws.
// Only what this hid is shown again (other code shows and hides meshes in these families too).
const GROUND_FAMILY=/^(Mapped lawns|Centre-line dashes|Railway tracks|Granite kerbstones|Helsinki harbour water and quays)/,groundRootsEvery=5000;let groundRoots=[],groundRootsAt=0;
function trimGround(now){
 if(now>groundRootsAt){groundRootsAt=now+groundRootsEvery;groundRoots=[];for(const top of scene.children)for(const o of [top,...top.children])if(GROUND_FAMILY.test(o.name))groundRoots.push(o);}
 const c=camera.position,range=c.y<25&&!captureMode&&!inspectionCamera&&!cinematic?REACH.ground:Infinity;
 for(const root of groundRoots)root.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||m.isBatchedMesh)return;const b=m.geometry.boundingSphere;if(!b)return;const e=m.matrixWorld.elements;
  if(hypot(b.center.x+e[12]-c.x,b.center.z+e[14]-c.z)-b.radius>range){if(m.visible){m.visible=false;m.userData.groundTrim=true;}}else if(m.userData.groundTrim){m.visible=true;m.userData.groundTrim=false;}});
}
const reachProps=[]; // phones: single heavy models with a reach of their own (userData.reach, metres), hidden past it at street level
function trimDraws(now){
 if(now<trimAt)return;trimAt=now+500;if(PHONE){trimGround(now);const c=camera.position,low=c.y<25&&!captureMode&&!inspectionCamera&&!cinematic;for(const m of reachProps)m.visible=!low||hypot(m.position.x-c.x,m.position.z-c.z)<m.userData.reach;}
 {const c=camera.position,range=overviewOn?-1:REACH.surface+Math.max(0,c.y-30)*3;for(const m of surfaceMeshes){const b=m.geometry.boundingSphere;if(b)m.visible=hypot(b.center.x-c.x,b.center.z-c.z)-b.radius<range;}} // further from high up (aerial shots)
 scene.traverse(o=>{if(o.castShadow&&(o.isMesh||o.isInstancedMesh)){let n=o.name,p=o.parent;while(!n&&p){n=p.name;p=p.parent;}if(n&&NO_SHADOW.test(n)&&!o.userData.keepShadow){o.castShadow=false;o.userData.castShadowWanted=false;}}}); /* castShadowWanted: the tile shadow culler turned them back on between trims */
 if(farCity){const cx=camera.position.x,cz=camera.position.z;for(const m of farCity.children){const b=m.geometry.boundingBox||(m.geometry.computeBoundingBox(),m.geometry.boundingBox);
  const fx=Math.max(Math.abs(b.min.x-cx),Math.abs(b.max.x-cx)),fz=Math.max(Math.abs(b.min.z-cz),Math.abs(b.max.z-cz));m.visible=overviewOn||overviewLanding||hypot(fx,fz)>FAR_START;}}
}
// The chase camera fades buildings in its way by switching their material to transparent: a different shader.
// Both versions are compiled when a building arrives, so the first fade no longer stalls a frame.
async function compileBoth(obj){
 const mats=new Set();obj.traverse(o=>{if(o.material&&!o.material.transparent&&o.userData.occlusion)mats.add(o.material);});
 await compileSafe(obj,camera,lightScene()).catch(()=>{});
 if(!mats.size)return;for(const m of mats){m.transparent=true;m.needsUpdate=true;}
 try{await compileSafe(obj,camera,lightScene());}catch{}finally{for(const m of mats){m.transparent=false;m.needsUpdate=true;}}
}
let lightProxy=null,lightsAt=0;
function lightScene(){const now=performance.now();if(!lightProxy||now-lightsAt>5000){const lights=[];scene.traverse(o=>{if(o.isLight)lights.push(o);});lightProxy??=Object.create(scene);const shown=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;};lightProxy.traverseVisible=cb=>{for(const l of lights)if(shown(l))cb(l);};lightsAt=now;}return lightProxy;}
const seenVariants=new Set();
const variantKey=m=>{const x=m.material;return [x.type,x.customProgramCacheKey?.()||'',x.onBeforeCompile?String(x.onBeforeCompile).length:0,!!x.map,!!x.vertexColors,!!x.transparent,x.side,!!x.alphaTest,m.castShadow,m.receiveShadow,!!m.geometry.attributes.color,!!m.geometry.attributes.uv,!!m.geometry.attributes.aGlass,!!m.geometry.attributes.aRel].join('|');};
async function loadPhoto(t){
 if(photoTiles.has(t.file))return;
 if(photoPromises.has(t.file))return photoPromises.get(t.file);
 const promise=(async()=>{
   const texture=await new THREE.TextureLoader().loadAsync(dataUrl(`${t.file}`));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   const m=new THREE.Mesh(new THREE.PlaneGeometry(t.size,t.size),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(t.x+t.size/2,.095,t.z+t.size/2);aerialGroup.add(m);photoTiles.set(t.file,m);
 })();photoPromises.set(t.file,promise);try{await promise;}finally{photoPromises.delete(t.file);}
}
async function updatePhotos(){
 if(!aerialIndex)return;
 const range=Math.max(260,viewSpan*Math.max(1,captureFrame.w/captureFrame.h)*.55+120);
 const dist=t=>hypot(Math.max(t.x-focus.x,0,focus.x-t.x-t.size),Math.max(t.z-focus.z,0,focus.z-t.z-t.size));
 await pool(aerialIndex.tiles.filter(t=>dist(t)<range).sort((a,b)=>dist(a)-dist(b)),4,loadPhoto);
 for(const t of aerialIndex.tiles){const m=photoTiles.get(t.file);if(m&&dist(t)>range+650){aerialGroup.remove(m);m.geometry.dispose();m.material.map.dispose();m.material.dispose();photoTiles.delete(t.file);}}
}
function initSurfaceStreamer(){
 surfaceStreamer??=createSurfaceStreamer({concurrency:3,onError:handleTileError,load:async (t,{signal}={})=>{
  const g=await surfaceTile(new Float32Array(await unpack(`${dataUrl(t.file)}.pack`)),data.water); // same URL geometry() used
  if(signal?.aborted||gameIsStopped()){g.dispose();return;}
  const m=new THREE.Mesh(g,surfaceMaterial);m.receiveShadow=true;releaseAfterUpload(m); /* street surfaces held ~70 MB of arrays nothing reads after upload */cityModel.add(m);surfaceMeshes.add(m);return m;
 }});
 surfaceStreamer.add(surfaceIndex);
}
async function ensureCityModel(){
 // Fog ends at 850 m. Load all ground surfaces that can be seen from this start,
 // then keep the same detail streaming ahead as the player travels.
 if(!cityModelPromise)cityModelPromise=(async()=>{
  initSurfaceStreamer();await surfaceStreamer.ensure(car,{radius:SURFACE_ENSURE}).catch(handleTileError); /* a ground chunk that fails three times is left out (the streamer tries it again later), not the whole game */
  await createTrees();createFallbackBuildings();if(data.stations){const st=createStationStructures(data.stations,data.buildings,groundAt);cityModel.add(st.group);addSolids(st.obstacles);setPits(st.wells);data.stationSolids=st.obstacles.filter(o=>o.part!=='column');if(st.people.length){const sp=st.people,cx=sp.reduce((t,q)=>t+q.x,0)/sp.length,cz=sp.reduce((t,q)=>t+q.z,0)/sp.length;stationPeople=createInstancedPeople(sp,{name:'Station kiosk staff and customers',center:{x:cx,z:cz},seed:907});cityModel.add(stationPeople.group);}data.stationDoors=st.doors; /* behind the counter and at the shelves of the stations' kiosks */}else setPits([]);
  const marketPeople=[];if(city.id==='copenhagen'){const h=createMarketHalls(data.buildings,groundAt,{trees:data.trees,road:(x,z)=>!!world?.roads?.at(x,z),coarse:touchScreen});if(h.halls.length){cityModel.add(h.group);addSolids(h.obstacles);marketPeople.push(...h.people);console.info('Market halls',h.halls.length,'with',h.count.bays,'bays,',h.count.parasols,'parasols,',h.count.stalls,'market stalls,',h.count.huts,'flower kiosks');}} // Torvehallerne (docs/places/torvehallerne.md)
  if(city.id==='copenhagen'){const p=createIsraelsPlads(data,groundAt);cityModel.add(p.group);addSolids(p.obstacles);addRaisedDecks(pladsDecks(groundAt));console.info('Israels Plads: a ball court in',p.count.bars,'bars,',p.count.planters,'round benches,',p.count.folds,'folds of',p.count.steps,'sitting steps,',p.count.houses,'stair houses');} // docs/places/israels-plads.md
  if(city.id==='copenhagen'){const ch=createCityHall(data.buildings,groundAt);if(ch){cityModel.add(ch.group);addSolids(ch.obstacles);addRaisedDecks(ch.decks);console.info('City Hall: a terrace at',ch.level.toFixed(2),'m with',ch.count.steps,'steps,',ch.count.lamps,'lamp columns,',ch.count.merlons,'battlements,',ch.count.bays,'bay windows');}const sq=createRaadhuspladsen(groundAt,data.buildings);cityModel.add(sq.group);addSolids(sq.obstacles);}
  if(city.id==='copenhagen'){const kn=createKongensNytorv(groundAt,{parks:data.parks});cityModel.add(kn.group);addSolids(kn.obstacles);}if(city.id==='copenhagen'){const gt=createGammeltorv(groundAt);cityModel.add(gt.group);addSolids(gt.obstacles);} // the bands, the railing and the benches round Krinsen
  if(city.id==='copenhagen'){const fc=createForecourt(groundAt);cityModel.add(fc.group);addSolids(fc.obstacles);} // the Central Station's forecourt: its flagpole, and the bus stops' roof on Bernstorffsgade (docs/places/hovedbanegaarden.md round 86)
  if(city.id==='copenhagen'){const cb=createChristiansborg(groundAt,{pavement:data.pavement,parks:data.parks,roads:data.roads});cityModel.add(cb.group);addSolids(cb.obstacles);} // Christiansborg: the boulders along Slotspladsen's edge, the riding ground in gravel, the spire's copper (docs/places/christiansborg.md)
  if(city.id==='copenhagen'){const og=createOstergade(groundAt);cityModel.add(og.group);} // Østergade: a plinth under the dark modern house, where bare ground showed between its mapped outline and the model's facets (docs/places/ostergade.md round 91)
  if(city.id==='copenhagen'){const pf=createPalaceFronts(groundAt);cityModel.add(pf.group);addSolids(pf.obstacles);addRaisedDecks(pf.decks);console.info('Christiansborg: the chapel\'s temple front with',pf.count.columns,'columns and',pf.count.steps,'steps, the gateway with',pf.count.gateColumns,'columns and',pf.count.urns,'urns on its balcony');} // docs/places/christiansborg.md round 90
  if(city.id==='copenhagen'){const sl=createSquareLanterns(groundAt);cityModel.add(sl.group);addSolids(sl.obstacles);console.info('Christiansborg Slotsplads:',sl.count.lanterns,'lanterns on stone feet');} // docs/places/christiansborg.md round 92
  if(city.id==='copenhagen'){const tv=createTivoliGate(groundAt);cityModel.add(tv.group);addSolids(tv.obstacles);console.info('Tivoli\'s main entrance: a gatehouse with',tv.count.columns,'columns,',tv.count.bulbs,'bulbs,',tv.count.posts,'ticket posts;',tv.count.kiosks,'poster columns');} // docs/places/tivoli.md round 93
  if(city.id==='copenhagen'){const mk=createMarbleChurch(groundAt);cityModel.add(mk.group);addSolids(mk.obstacles);addRaisedDecks(mk.decks);console.info('The Marble Church: a copper skin on the dome with',mk.count.ribs,'ribs and',mk.count.eyes,'round windows, glass in',mk.count.panes,'niches, a temple front with',mk.count.columns,'columns');} // docs/places/marmorkirken.md round 94
  if(city.id==='copenhagen'){const am=createAmalienborg(groundAt);cityModel.add(am.group);addSolids(am.obstacles);} // Amalienborg: the colonnade across Amaliegade, the posts and chains round the statue (docs/places/amalienborg.md)
  if(city.id==='copenhagen'){const hp=createHojbroPlads(groundAt);cityModel.add(hp.group);addSolids(hp.obstacles);const gs=createGammelStrand(groundAt);cityModel.add(gs.group);addSolids(gs.obstacles);addRaisedDecks(gs.decks);{const am=createAmagertorv(groundAt);cityModel.add(am.group);console.info('Amagertorv: granite in a pattern,',am.count.stones,'stones');}{const hf=createHojbroFloor(groundAt);cityModel.add(hf.group);console.info('Højbro Plads: setts,',hf.count.m2,'m2 in',hf.count.triangles,'triangles');}console.info('Højbro Plads: Absalon on',hp.count.courses,'courses, the Stork Fountain with',hp.count.storks,'storks; Gammel Strand: the fishwife,',gs.count.benches,'benches, a lower quay of',gs.count.length,'m with',gs.count.steps.join(' and '),'steps down to it');
   if(blenderLoads?.casts)readyGate.then(()=>blenderLoads.casts()).then(c=>{if(!c||!hp.group.parent)return;console.info('Statues cast from the game\'s models: Absalon',hp.cast(c),'the fishwife',gs.cast(c));}).catch(e=>console.warn('Statues not cast, the plain ones stay:',e?.message||e));} /* docs/places/hojbro-plads.md, docs/places/gammel-strand.md */ // the City Hall's front and terrace, the Dragon Fountain (docs/places/raadhuspladsen.md)
  if(city.id==='copenhagen'){const cs=createCentralStation(data.buildings,groundAt);if(cs){cityModel.add(cs.group);addSolids(cs.obstacles);}} /* the middle pavilion's half-round window and the forecourt's kiosk (docs/places/hovedbanegaarden.md) */if(city.id==='copenhagen'){const rt=createRoundTower(data.buildings,groundAt);if(rt){cityModel.add(rt.group);addSolids(rt.obstacles);roundTowerDoor=rt.door;console.info('Round Tower:',JSON.stringify(rt.count));}} /* its rows of windows, its porch, the rebus and the railed deck on the model's plain drum; the bronze and the granite blocks on the square (docs/places/rundetaarn.md) */if(city.id==='copenhagen'){const k=createKultorvet(data,groundAt,{coarse:touchScreen});cityModel.add(k.group);addSolids(k.obstacles);marketPeople.push(...k.people);data.kultorvetRings=k.rings;console.info('Kultorvet: a fountain with',k.count.jets,'jets and',k.count.sitters,'on its rim, a stall of',k.count.crates,'crates and',k.count.buckets,'buckets under',k.count.parasols,'parasols,',k.count.benches,'round benches, a mast of',k.count.lamps,'lamps');} // docs/places/kultorvet.md
  if(city.id==='copenhagen'&&cphParkBridge){const b=createParkBridge(cphParkBridge,{water:lakeLevel(parkLake(data),waterAt),groundAt});cityModel.add(b.group);addSolids(b.obstacles);console.info('Ørstedsparken\'s bridge:',b.count.planks,'planks,',b.count.bars,'lattice bars,',b.count.trestles,'trestles,',b.count.piers,'stone piers');} // docs/places/ørstedsparken.md
  if(city.id==='copenhagen'&&hasTerrain()){const b=createLakeBushes(data,groundAt);if(b.count){cityModel.add(b.group);console.info('Ørstedsparken: bushes along the lake\'s shore',b.count);}} // its banks are planted down to the water
  cphMonuments=null;if(city.id==='copenhagen'&&data.monuments?.items?.length){cphMonuments=createMonuments(data.monuments.items,groundAt);cityModel.add(cphMonuments.group);addSolids(cphMonuments.obstacles);if(cphCastFrom)cphMonuments.setModels(cphCastFrom);console.info('Monuments',cphMonuments.count.monuments,'of the city\'s register drawn');} // the bronzes in Ørstedsparken (copenhagen/monuments.js); their figures come with the walkers' models
  if(data.fences?.rows?.length){const f=createFences(data.fences,groundAt);cityModel.add(f.group);addSolids(f.obstacles);console.info('Fences',data.fences.rows.length,'stretches,',f.count.bars,'bars,',f.count.pillars,'gate pillars');} // the edges of parks as they were seen: railings, hedges, gates (fences.json); solid for the car and for feet
  if(data.cycleLanes?.lines?.length){const c=createCycleLanes(data.cycleLanes,groundAt);cityModel.add(c.mesh);console.info('Cycle lanes through junction mouths',c.count.lines,'lines,',Math.round(c.count.metres),'m');} // the riders' lane where no track is drawn: white lines (cycle-lanes.json, scripts/bike-lines.py)
  if(city.id==='copenhagen'&&data.arcades?.length){const as=createArcadeStalls(data.arcades,groundAt);cityModel.add(as.group);addSolids(as.obstacles);marketPeople.push(...as.people);console.info('Stalls under the arches',JSON.stringify(as.count));} /* Regensen's arches opposite the Round Tower (copenhagen/arcade-stalls.js) */
  if(data.shops?.length){const sh=createShops({shops:data.shops,arcades:data.arcades},groundAt,{clear:wellRings(data.stationSolids)});cityModel.add(sh.group);addSolids(sh.obstacles);walkPiers.add([...sh.obstacles.filter(o=>o.part==='column'),...sh.cameraSolids]);shopRooms.add(sh.cameraSolids.filter(q=>q.room));data.stationDoors=[...(data.stationDoors||[]),...sh.doors];if(sh.people.length){const sp=[...sh.people,...marketPeople] /* and the sellers and buyers at Torvehallerne's stalls */,cx=sp.reduce((t,q)=>t+q.x,0)/sp.length,cz=sp.reduce((t,q)=>t+q.z,0)/sp.length;shopPeople=createInstancedPeople(sp,{name:'Shop staff and customers outside',center:{x:cx,z:cz},seed:1319,range:Math.max(650,...sp.map(q=>Math.hypot(q.x-cx,q.z-cz)))+300,cells:crowdCells(sp)}); /* cells: the crowd is spread over the whole centre since its range grew (ship 237); only the people near the player are moved and drawn */ /* range: the crowd is drawn while the player is that near its middle. At the 650 m it was made with (Nørreport's shops alone) nobody stood at Østergade's east end, 700 m from the middle of them all: no one behind a counter there, no one at a table (the helper on ship 236) */cityModel.add(shopPeople.group);shopStaff=shopPeople.people.filter(q=>q.staff);}} /* shops in house fronts: a name band, a door walkers use, lit windows, stands and tables outside (copenhagen/shops.js; Daniel, 25 Dec: "also the shops there, like in real life") */ // station roofs on their columns, glass pavilions, stair heads, towers (station.js)
 })();
 return cityModelPromise;
}
function rebuildSea(groundExtent){
 const next=createSea(data.water,data,{helsinkiHarbour:city.scenery==='helsinki',groundExtent,deckColor:city.era===1760?'#6b5e4e':'#4a4b4d',deckTexture:city.era===1760?'setts':'asphalt',skipBollards:city.id==='copenhagen'?(x,z)=>onQuaySteps(x,z,.8):null /* the quay's own mooring posts stood up through Gammel Strand's wall */}),old=sea;tintSea(next);if(hasTerrain()){raiseBridgeDecks(next.group.userData.bridges,(x,z)=>inWaterPolygons(data.water,x,z));settleBridgeDecks(next.group);}setSurfaceBridges(next.group.userData.bridges);
 sea=next;cityModel.add(next.group);ground.geometry.dispose();ground.geometry=next.groundGeometry;
 if(!old)return;
 cityModel.remove(old.group);
 const materials=new Set(),textures=new Set();
 old.group.traverse(o=>{o.geometry?.dispose();for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])materials.add(m);});
 materials.add(old.material);
 for(const material of materials){
  for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
  for(const uniform of Object.values(material.uniforms||{}))if(uniform.value?.isTexture)textures.add(uniform.value);
  material.dispose();
 }
 for(const texture of textures)texture.dispose();
}
function updateDataCounts(){
 const fmt=n=>Number.isFinite(n)?Math.max(0,Math.trunc(n)).toLocaleString('en'):'0';
 $('data-counts').innerHTML=`<div><strong>${fmt(data.buildings.length)}</strong>loaded footprints</div><div><strong>${fmt(roofIndex.buildings)}</strong>${city.scenery==='helsinki'?'loaded 3D buildings':'modeled buildings'}</div><div><strong>${fmt(data.trees.filter(t=>!t.inferred).length)}</strong>loaded registered trees</div>`;
}
async function visitStart(destination,button){
 if(switchingStart||!ready)return;
 switchingStart=true;const version=++startVisitVersion;mobileControls.release();keys.clear();
 const label=button.textContent,buttons=[...$('landmark-buttons').querySelectorAll('button')];
 for(const b of buttons)b.disabled=true;
 button.textContent=`Loading ${destination.name}…`;button.setAttribute('aria-busy','true');
 try{
  await extensionStreamer.ensureStart(destination);
  const near=roofIndex.tiles.filter(t=>tileDistance(t,destination)<430).sort((a,b)=>tileDistance(a,destination)-tileDistance(b,destination));
  await Promise.all([surfaceStreamer.ensure(destination,{radius:SURFACE_ENSURE}),pool(near,4,t=>loadRoof(t,destination))]);
  // GPU uploads are spread across frames, including while this dialog is open.
  while(uploads.size){if(gameIsStopped())throw Error('The game stopped while loading this place');await new Promise(requestAnimationFrame);}
  if(version!==startVisitVersion||!$('map-dialog').open)return; // Closing the map cancels the jump, while its downloads remain useful.
  closeDialogs();setStart(destination);history.replaceState(null,'',startUrl(location,city,destination));
  if(!started)start();else toast(`Starting at ${destination.name}.`);
 }catch(error){console.error(error);toast(`Could not load ${destination.name}. Choose it again to retry.`,{important:true});}
 finally{switchingStart=false;button.textContent=label;button.removeAttribute('aria-busy');for(const b of buttons)b.disabled=false;}
}
function tileDistance(t,at=focus){const b=t.bbox;return hypot(Math.max(b[0]-at.x,0,at.x-b[2]),Math.max(b[1]-at.z,0,at.z-b[3]));}
// One tile pass at a time. A call while one runs (e.g. stepping through starts) asks for one more pass after it.
let tilePass=null,tilePassAgain=false;
function updateTiles(){
 if(tilePass){tilePassAgain=true;return tilePass;}
 tilePass=(async()=>{try{do{tilePassAgain=false;await runTilePass();}while(tilePassAgain);}finally{tilePass=null;}})();
 return tilePass;
}
function dropTile(t,m){detailScheduler.cancel(t.file);cityModel.remove(m);m.children.forEach(c=>{c.geometry.dispose();disposeMaterial(c.material);disposeMaterial(c.customDepthMaterial);});m.userData.textures.forEach(x=>{x.image?.close?.();x.dispose();});loadedTiles.delete(t.file);}
const tileFailedAt=new Map();
const DETAIL_BEHIND=240,_camDir=new THREE.Vector3();
// Is every corner of the tile behind the camera (more than 100 degrees off the way it looks)? Then letting it go shows nothing.
function behindCamera(t){
 camera.getWorldDirection(_camDir);const fx=_camDir.x,fz=_camDir.z,l=hypot(fx,fz);if(l<.2)return false; /* looking straight down (map view) */const b=t.bbox,cx=camera.position.x,cz=camera.position.z;
 for(const [x,z] of [[b[0],b[1]],[b[2],b[1]],[b[0],b[3]],[b[2],b[3]]]){const dx=x-cx,dz=z-cz;if((dx*fx+dz*fz)/l>-.17*hypot(dx,dz))return false;}
 return true;
}
async function runTilePass(){
 if(!roofIndex)return;
 // Tiles where the car is heading load as early as tiles where it is.
 const above=overviewOn&&aboveReal,range=above?ABOVE_REAL.reach+10:430,ahead=above?null:aheadPoint(car),priority=t=>tilePriority(t,focus,ahead); // from above: round the point looked at, as far as the view is real (realFromAbove)
 const near=roofIndex.tiles.filter(t=>priority(t)<range).sort((a,b)=>priority(a)-priority(b));
 // One tile that fails (a dropped fetch on 4G, a decode error) used to reject the pass before the unload/LOD loop
 // below, freezing both for as long as it stayed near; it is now skipped for 20 s and retried.
 const now=performance.now();await pool(near.filter(t=>!(now-(tileFailedAt.get(t.file)??-1e9)<20000)),4,t=>loadRoof(t).catch(e=>{if(aborted(e))return;tileFailedAt.set(t.file,performance.now());handleTileError(e);}) /* a cancelled tile is not held back 20 s */);
 for(const t of roofIndex.tiles){const m=loadedTiles.get(t.file);if(!m)continue;
  const d=tileDistance(t);
  // Phones: a tile that got its detailed fronts and now lies well behind the camera goes too (and loads again as plain
  // shells while it is in range). The fronts are shown within 45-75 m, but a tile kept them until it was 700 m away: a
  // short drive from Nyhavn round Kongens Nytorv and Gothersgade took the fronts in memory from 2.1 M to 6.3 M vertices.
  if(PHONE&&m.userData.detailed&&d>DETAIL_BEHIND&&behindCamera(t)){dropTile(t,m);continue;}
  if(d>(PHONE?700:1000)&&!(above&&tileDistance(t,car)<430)){dropTile(t,m);continue;} /* looking at another part of town from above, the tiles round the car stay (hidden): dropped, they all loaded again in the first seconds of the drive */ // phones let a tile go at 700 m: none is loaded further than ~590 m ahead (430 m of the car or of the point it is heading for), so only what lies behind goes sooner
  const want=tileLevel(m.userData.level,d),level=applyTileLod(m,above?(d>ABOVE_REAL.reach+40?'hidden':'far'):overviewOn&&want==='near'?'far':want,focus); // from above a tile is its merged shell, however near the point looked at (roofs are all that shows), and drawn as far as they are loaded
  // Only near-level tiles are worth the worker's time, nearest first.
  if(level==='near'&&m.userData.pending)detailScheduler.request(t.file,priority(t),()=>detailTile(m),handleTileError);
  else if(level!=='near')detailScheduler.cancel(t.file);
 }
 applyTreeLod(treeChunks,focus,leafGeometries);speciesTrees?.update(focus);shadowCuller.update(focus);
 harbour?.group.userData.terminalDetails?.fleetLod?.(focus); // parked fleet: box level beyond 150 m, hidden past the fog
}
function drawMapBase(){
 const ctx=mapCache.getContext('2d'),s=mapCache.width/mapView.size;
 ctx.fillStyle='#d9dccc';ctx.fillRect(0,0,mapCache.width,mapCache.height);
 ctx.save();ctx.translate(mapCache.width/2-mapView.cx*s,mapCache.height/2-mapView.cz*s);ctx.scale(s,s);
 const fill=(items,color)=>{ctx.fillStyle=color;for(const b of items){ctx.beginPath();for(const r of b.rings){r.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();}ctx.fill('evenodd');}};
 fill(data.water,'#b3ced0');drawLakeMap(ctx,'#b3ced0');fill(data.parks.filter(p=>/Nurm|Mets|Pensas|Niit/.test(p.kind)),'#b5c69f');fill(data.pavement,'#edeade');fill(data.roads,'#f4f2e9');fill(data.buildings,'#a4aca1');
 ctx.beginPath();ctx.arc(0,0,RADIUS,0,Math.PI*2);ctx.strokeStyle='#d95e3b';ctx.lineWidth=5;ctx.setLineDash([18,20]);ctx.stroke();
 // Extension outlines: the drivable corridor beyond the circle.
 for(const multi of mapView.playable)for(const poly of multi){ctx.beginPath();poly[0].forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.stroke();}
 ctx.setLineDash([]);
 ctx.restore();
}
function mapCar(ctx,x,z,heading,scale=1){ctx.save();ctx.translate(x,z);ctx.rotate(-heading);ctx.fillStyle='#dc5b36';ctx.strokeStyle='#fff9ee';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-8*scale);ctx.lineTo(5*scale,6*scale);ctx.lineTo(0,3*scale);ctx.lineTo(-5*scale,6*scale);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
function mapPolice(ctx,project,scale){
 const state=police?.snapshot();if(!state)return;
 const searching=state.status==='SEARCHING';
 if(searching&&state.lastSeen){const [x,y]=project(state.lastSeen);ctx.save();ctx.strokeStyle='#387dc6';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.arc(x,y,45*scale,0,Math.PI*2);ctx.stroke();ctx.restore();}
 for(const unit of state.units){const [x,y]=project(unit);ctx.save();ctx.translate(x,y);ctx.rotate(-unit.heading);
  if(searching){ctx.fillStyle='#4188ca33';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,Math.min(145*scale,65),-Math.PI/2-Math.PI/3,-Math.PI/2+Math.PI/3);ctx.closePath();ctx.fill();}
  ctx.shadowColor='#102b45';ctx.shadowBlur=3;ctx.fillStyle=Math.floor(performance.now()/450)%2?'#207be1':'#dc4644';ctx.strokeStyle='white';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(7,6);ctx.lineTo(-7,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
 ctx.canvas.dataset.policeMarkers=String(state.units.length);
 ctx.canvas.setAttribute('aria-label',`City map${state.level?` — ${state.units.length} police units, ${state.status.toLowerCase()}`:''}`);
}
// The minimap's map, labels, route and police are drawn around an anchor into a larger offscreen canvas at the HUD's pace
// (every 140 ms, or sooner when the car has used up most of the margin); each frame only copies the window around the car
// and draws the targets and the player's arrow, so the map slides with the car instead of jumping seven times a second.
const minimapBase=document.createElement('canvas'),MINIMAP_MARGIN=80;let minimapAnchor=null;
function drawMinimapBase(canvas,span){const M=MINIMAP_MARGIN,W=canvas.width,H=canvas.height;if(minimapBase.width!==W+2*M||minimapBase.height!==H+2*M){minimapBase.width=W+2*M;minimapBase.height=H+2*M;}
 const ctx=minimapBase.getContext('2d'),BW=minimapBase.width,BH=minimapBase.height,ax=car.x,az=car.z,s=mapCache.width/mapView.size,cx=mapCache.width/2+(ax-mapView.cx)*s,cz=mapCache.height/2+(az-mapView.cz)*s,k=W/span,sw=BW/k*s,sh=BH/k*s;
 ctx.fillStyle='#b3ced0';ctx.fillRect(0,0,BW,BH);ctx.drawImage(mapCache,cx-sw/2,cz-sh/2,sw,sh,0,0,BW,BH);
 const P=p=>[BW/2+(p[0]-ax)*k,BH/2+(p[1]-az)*k];mapPolice(ctx,p=>P([p.x,p.z]),k);
 if(minimapBase.dataset.policeMarkers!==undefined)canvas.dataset.policeMarkers=minimapBase.dataset.policeMarkers;{const label=minimapBase.getAttribute('aria-label');if(label&&canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label);}
 if(cph){const r=cph.route?.();ctx.save();
  // Named places (the start points) as small labels, so you always know what is near.
  ctx.font='600 10px Manrope,sans-serif';ctx.textAlign='center';for(const l of data?.landmarks||[]){const [x,y]=P([l.x,l.z]);if(x<8||y<8||x>BW-8||y>BH-8)continue;ctx.fillStyle='#2b2d2f';ctx.beginPath();ctx.arc(x,y,2.6,0,Math.PI*2);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='rgba(248,245,238,.9)';ctx.strokeText(l.name,x,y-6);ctx.fillText(l.name,x,y-6);}
  if(r?.length>1){ctx.strokeStyle=city?.era===1760?'#c08a2a':'#7b3fe4';ctx.lineWidth=5;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();r.forEach((p,i)=>{const [x,y]=P(Array.isArray(p)?p:[p.x,p.z]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}
  ctx.restore();}
 minimapAnchor={x:ax,z:az,span,w:W,h:H};
}
// rebuild: the HUD tick (labels, route and police markers refreshed); otherwise only when the window would run out.
function drawMinimap(rebuild=false){if(!car)return;const canvas=$('minimap'),ctx=canvas.getContext('2d'),span=police?.level?420:1250,W=canvas.width,H=canvas.height,M=MINIMAP_MARGIN,k=W/span;
 let a=minimapAnchor;if(rebuild||!a||a.span!==span||a.w!==W||a.h!==H||Math.abs(car.x-a.x)*k>M*.8||Math.abs(car.z-a.z)*k>M*.8){drawMinimapBase(canvas,span);a=minimapAnchor;}
 ctx.drawImage(minimapBase,M+(car.x-a.x)*k,M+(car.z-a.z)*k,W,H,0,0,W,H);
 if(cph){const P=p=>[W/2+(p[0]-car.x)*k,H/2+(p[1]-car.z)*k];
  for(const t of cph.minimapTargets()){let [x,y]=P(t.p);const m=12,cx=W/2,cy=H/2,dx=x-cx,dy=y-cy,f=Math.min(1,(cx-m)/Math.max(1e-6,Math.abs(dx)),(cy-m)/Math.max(1e-6,Math.abs(dy)));if(t.small&&f<1)continue;x=cx+dx*f;y=cy+dy*f;
   ctx.fillStyle=t.color;ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,f<1?6:8,0,Math.PI*2);ctx.fill();ctx.stroke();}}
 mapCar(ctx,W/2,H/2,car.heading,1.25);ctx.fillStyle='#34483d';ctx.font='18px sans-serif';ctx.textAlign='start';ctx.fillText('N',W-26,25);
}
function drawCityMap(){const canvas=$('city-map'),ctx=canvas.getContext('2d');const side=canvas.height;ctx.fillStyle='#b3ced0';ctx.fillRect(0,0,canvas.width,canvas.height);const offset=(canvas.width-side)/2;ctx.drawImage(mapCache,offset,0,side,side);const s=side/mapView.size,mx=x=>canvas.width/2+(x-mapView.cx)*s,mz=z=>canvas.height/2+(z-mapView.cz)*s;for(const [i,l] of data.landmarks.entries()){const x=mx(l.x),z=mz(l.z);ctx.fillStyle='#f8f5eb';ctx.strokeStyle='#758670';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,z,11,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#34483d';ctx.font='600 11px sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),x,z+4);}mapPolice(ctx,p=>[mx(p.x),mz(p.z)],s);mapCar(ctx,mx(car.x),mz(car.z),car.heading,1.35);}
// Tram sections and bus bodies: cars never drive or spawn into them (mobility.js).
const TALL=[],tallBehind=c=>{TALL.length=0;if(!c)return TALL;for(const list of [buses?.bodies,tramSim?.bodies])if(list)for(const b of list)if(b.ref!==c&&Math.abs(b.x-c.x)<24&&Math.abs(b.z-c.z)<24)TALL.push(b);return TALL;}; // the buses and trams within reach of the chase camera's boom (the bus the player drives is not one)
const transitBodies=()=>[...(tramSim?.bodies||[]),...(buses?.bodies||[]),...(travel?.parkedBodies()||[]),...(parkedCars?.movedBodies()||[])]; // pushed parked cars: traffic stops for one shoved into its lane
// Upright knockable furniture (benches, racks, bikes, bollards) near the player, as boxes: only the car kicks them, so on
// foot or riding they block like before (refreshed every 250 ms; the sets are tens of thousands strong).
const rangedProps=[]; /* instanced props drawn near the player only (instance-range.js); updated each frame */
let furnitureNear=[],furnitureNearAt=-1e9,furnitureSets=null; // furnitureSets: the mapped furniture (set at boot)
const nearFurniture=()=>{if(!car||travel?.mode==='car'||!(furnitureSets?.knockables?.near||parkedCars))return [];const now=performance.now();if(now-furnitureNearAt>250){furnitureNearAt=now;furnitureNear=furnitureSets?.knockables?.near?furnitureSets.knockables.near(car.x,car.z,20):[];parkedCars?.near(car.x,car.z,20,furnitureNear);if(Array.isArray(periodLife?.knockables))for(const k of periodLife.knockables)k.near?.(car.x,car.z,20,furnitureNear);}return furnitureNear;}; /* 1760: the quay cargo (barrels, crates, sacks) too: the coach knocks it over, on foot you walked through it */
const nearRiders=()=>{const out=[];if(car&&typeof cyclists!=='undefined'&&cyclists?.riders)for(const c of cyclists.riders)if(!c.playerTaken&&(c.deckY!=null)===(car.deckY!=null)/* up on a raised deck or below it: not in each other's way */&&Math.abs(c.x-car.x)<30&&Math.abs(c.z-car.z)<30)out.push({x:c.x,z:c.z,heading:c.heading||0,halfWidth:.32,halfLength:.9,speed:c.speed||0});return out;}; // NPC cyclists: a walker or the player's bike passed through them
const travelObstacles=()=>[...(mobility?.cars.filter(c=>c.edge)||[]),...(tramSim?.bodies||[]),...(buses?.bodies||[]),...(police?.obstacles||[]),...nearFurniture(),...(travel?.mode!=='car'?nearRiders():[]),...(boatRides&&car&&(travel?.mode==='boat'||travel?.mode==='walk')?boatRides.bodies(car.x,car.z,travel.mode==='boat'?45:20):NO_CARS) /* the hulls moored near, and the tour boats: in a taken boat's way */];
const KERB_CARS=[],NO_CARS=[],RACK_RIDES=[];let rackRides=null; // rackRides: the mapped furniture's rideSourcesNear once the city's furniture is built (the furniture itself is local to the city's load)
// Footways along a bridge that is drawn as a deck over the ground (terrain.js dryDecks: Langeliniebroen): walkers stand on the
// ground (groundAt), so on those they would cross the rail yard under the bridge. Left out of the walkers' graph; riders have the deck (city-cyclists.js linkDeck) and so has the player.
// Houses under a bridge drawn as a deck: the city's 3D model has the bridge over them scanned in with them (quay.js
// partsUnderDecks: the white shed under Langeliniebroen). Such a part is hidden and the footprints it covered are drawn as
// plain sheds SHED_UNDER_DECK high in the part's wall colour (createFallbackBuildings reads `wall`). Returns their ids.
const SHED_UNDER_DECK=3;
function shedsUnderDecks(decks,buildings=data.buildings,parts=roofIndex?.tiles?.flatMap(t=>t.parts)||[]){const out=[],hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
 for(const [p] of partsUnderDecks(decks,parts,groundAt)){placeHidden.add(p.id);const own=new RegExp('^model-'+p.id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'-\\d+$');
  for(const b of buildings){if(!('kk-'+b.id===p.id||own.test(b.id)))continue;b.height=SHED_UNDER_DECK;b.cover=0;if(p.color)b.wall=hex(p.color);out.push(b.id);}}
 return out;}
function offDecks(m){const D=dryDecks();if(!D.length||!m?.walks?.edges)return m;const on=e=>{const a=e.points[Math.floor((e.points.length-1)/2)],b=e.points[Math.ceil((e.points.length-1)/2)],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;return D.some(d=>x>=d.bbox[0]&&x<=d.bbox[2]&&z>=d.bbox[1]&&z<=d.bbox[3]&&pointInPolygon(x,z,d.rings)&&d.heightAt(x,z)-groundAt(x,z)>1);};
 const edges=m.walks.edges.filter(e=>!on(e));return edges.length===m.walks.edges.length?m:{...m,walks:{...m.walks,edges}};}
function interactTravel(id=null){
 if(!ready||!started||paused||mapOpen||police?.busted)return;
 // Wanted players may still get out and run: the pursuit follows travel.actor, and units arrest a stopped player on foot too.
 const result=travel.interact(id,travelObstacles());
 if(result.ok){peopleInteraction?.close();cameraTransition={elapsed:0,position:camera.position.clone(),target:camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()),6)};car=travel.actor;playerCars.sync(travel);driveCamera.shake=0;driveCamera.lastSpeed=0;updateHUD(performance.now());}
 if(!result.ok)toast(result.message);else if(result.swim)toast('In the water. Swim to the bank to climb out, or up to a boat.'); /* F on a boat with no quay in reach (player-travel.js SWIM) */$('world').focus();
}
const NEARBY_PEOPLE=[],nearbyPeople=()=>{const out=NEARBY_PEOPLE;out.length=0;for(const l of [mobility?.people,detailPeople,marketShopRenderer?.vendors,shopStaff])if(l)for(let i=0;i<l.length;i++)out.push(l[i]);return out;}; // every frame: one list refilled, not a ~350-entry spread copy (people-interaction.js reads it, never keeps it)
const canTalk=()=>ready&&started&&!paused&&!mapOpen&&!captureMode&&!police?.busted&&travel?.mode==='walk';
// Postcard snapshot: render this frame, then shrink the canvas into a 320 px JPEG for the album.
function snapPhoto(){
 ROOM_MARK.value=post?0:1;if(post)post.render(scene,camera);else renderer.render(scene,camera);
 const src=renderer.domElement,w=320,h=Math.round(320*src.height/src.width),c=document.createElement('canvas');c.width=w;c.height=h;
 c.getContext('2d').drawImage(src,0,0,w,h);return c.toDataURL('image/jpeg',.72);
}
function talkToPerson(){
 if(!canTalk()||gullEncounter.snapshot().phase==='chase')return false;
 const result=peopleInteraction.interact(car,nearbyPeople(),{enabled:true});
 if(result.ok&&!result.closed){marketShop?.close();refreshMarketUI();}
 if(!result.ok&&result.message)toast(result.message);
 return !!result.ok;
}
function replyToPerson(id){
 if(!canTalk())return;
 const result=peopleInteraction.choose(id);
 if(result?.action?.type==='shop'){
  const opened=marketShop?.openStall(result.action.stallId,car);
  if(opened?.message)marketUI.say(opened.message);
  refreshMarketUI();
 }
}
// Market stalls: E (or the prompt button) opens the nearby stall's card, eats what is in hand, or closes the card; 1–5 buy.
function refreshMarketUI(){marketUI.update(marketShop?.snapshot(),{hidden:!canTalk()||!!peopleInteraction?.session,encounter:gullEncounter.snapshot()});}
function heldFoodTarget(){const hand=travelRenderer.hand();return hand?{x:hand.x,y:hand.y-groundAt(hand.x,hand.z),z:hand.z}:undefined;}
function applyGullDrop(event){if(event?.drop)marketShop?.drop({hand:event.hand});}
function announceGulls(){for(const message of gullEncounter.drainMessages())marketUI.say(message,{seconds:4});}
// Once per snack: a gull that walks right up gets a mention.
function noticeGulls(){const h=marketShop?.hand;if(!h||h.item.encounter==='gulls'||h.gull||!marketShop.lure()||!birds)return;if(birds.life.birds.some(b=>b.lured&&b.state==='ground'&&hypot(b.x-car.x,b.z-car.z)<3.6)){h.gull=true;marketUI.say(`A gull has its eye on your ${h.item.name.toLowerCase()}.`);}}
function marketAction(){
 if(!canTalk()||!marketShop)return;
 if(gullEncounter.snapshot().phase==='chase'&&marketShop.hand?.item.encounter==='gulls'){
  applyGullDrop(gullEncounter.drop(car,marketShop.hand,heldFoodTarget()));announceGulls();refreshMarketUI();return;
 }
 const r=marketShop.action(car,{enabled:true});if(r.opened)peopleInteraction?.close();if(r.message)marketUI.say(r.message);refreshMarketUI();
}
function buyAtStall(id){if(!canTalk()||!marketShop?.open)return;const r=marketShop.buy(id);if(r.message)marketUI.say(r.message);refreshMarketUI();}
// Welcome-card picker: load the picked start the way the map dialog does, then move the preview there.
// Only the latest pick applies; earlier downloads stay useful as cache.
async function previewStart(destination){
 if(!ready||started||switchingStart)return;
 const version=++previewVersion;previewing=true;startPicker.busy(true);
 try{
  await extensionStreamer.ensureStart(destination);
  const near=roofIndex.tiles.filter(t=>tileDistance(t,destination)<430).sort((a,b)=>tileDistance(a,destination)-tileDistance(b,destination));
  await Promise.all([surfaceStreamer.ensure(destination,{radius:SURFACE_ENSURE}),pool(near,4,t=>loadRoof(t,destination))]);
  if(version!==previewVersion||started)return;
  setStart(destination);history.replaceState(null,'',startUrl(location,city,destination));
 }catch(error){
  if(!aborted(error))console.error(error);if(version!==previewVersion||aborted(error))return; // stepping on in the picker cancels the last preview's downloads: no error
  startPicker.set(startPoint);toast(`Could not load ${destination.name}. Try it again.`,{important:true});
 }finally{
  if(version===previewVersion){previewing=false;startPicker.busy(false);if(startAfterPreview){startAfterPreview=false;start();}}
 }
}
// Copenhagen: the same spot in the other century (today ↔ 1760). The next load starts where the car is.
// While you play, the other century's data loads quietly into the browser cache, so Y comes up from cache.
let eraPrefetched=false;
async function prefetchOtherEra(){
 if(eraPrefetched||!city?.id?.startsWith('copenhagen')||!car)return;eraPrefetched=true;
 const net=navigator.connection;if(net&&(net.saveData||net.type==='cellular'||/2g|3g/.test(net.effectiveType||'')))return; // 15-20 MB for a switch the player may never make: not on Data Saver, mobile data or a slow link (browsers that report it)
 const other=CITIES[city.id==='copenhagen'?'copenhagen-1760':'copenhagen'];if(!other?.dataRoot)return;
 const get=f=>fetch(`${other.dataRoot}/${f}`,{priority:'low'}).then(r=>r.ok?r:null).catch(()=>null);
 const files=['city.pack','mobility.json','surface-index.json','landcover.json','trams.json','terrain.pack','anchors.json','boats.json','furniture.json','bus-corridors.json','duplicates.json','insets.json','recolour.json',...(other.era===1760?['era.json','stalls.json']:['stations.json','kerb-joins.json','lane-ground.json','pedestrian-streets.json','parked.json','unmodelled.json','cafes.json','pieces.json','facades.json','quay-shores.json','rails.json','annexes.json','signal-posts.json','shops.json','street-survey.json','kerb-level.json','kerb-edges.json','house-colours.json','fences.json','model-sunk.json','house-slots.json'])]; // only what that era has (no 404s)
 for(const f of files)await get(f);
 const idx=await get('buildings3d-index.json').then(r=>r?.json()).catch(()=>null);
 const near=(idx?.tiles||[]).filter(t=>hypot((t.bbox[0]+t.bbox[2])/2-car.x,(t.bbox[1]+t.bbox[3])/2-car.z)<500);
 for(const t of near)await get(t.file);
}
function eraJump(){
 const to=city.id==='copenhagen'?'copenhagen-1760':'copenhagen';if(!CITIES[to]||!car)return;if(started&&police?.level>0){toast('Lose the police first.');return;} // no time travel out of a chase
 {const drop=started&&cph?.timed?.();if(drop&&!(eraSure>performance.now())){eraSure=performance.now()+8000;toast(`Travelling in time drops your ${drop}. ${document.body.classList.contains('touch')?'Tap Travel in time':'Press '+keyLabel('Y')} again to go anyway.`,{important:true,ms:6000});return;}} // the page reloads: a delivery, race or timed saga on the go was dropped without a word
 try{sessionStorage.setItem('era-jump',JSON.stringify({to,x:car.x,z:car.z,heading:car.heading,look:look?.name}));}catch{}
 showEraCard(to==='copenhagen'?'today':'1760');track('era_switch',{to:to==='copenhagen'?'today':'1760'});
 const u=new URL(location.href);u.searchParams.set('city',to);u.searchParams.delete('start');u.searchParams.delete('race');setTimeout(()=>{location.replace(u.href);},450); /* replace: the era left is not kept behind as a page to go back to (with its graphics memory; game-resilience.js onPark) */
}
function showEraCard(era,hold=false){
 let el=document.getElementById('era-card');if(!el){el=document.createElement('div');el.id='era-card';document.body.append(el);}
 el.innerHTML=era==='1760'?'<p>Travelling back to</p><h2>Copenhagen, 1760</h2><p>Frederik V is king. The city ends at the ramparts. Mind the horses.</p>':'<p>Back to</p><h2>Copenhagen, today</h2><p>Bikes, harbour baths and rød pølse.</p>';
 el.className='show';if(!hold)return;setTimeout(()=>{el.className='';},3200);
}
// An era arrival is named after the nearest place: the URL (?start=) and "Back on the road at …" need a real start, not "1760".
const nearestPlaceName=(list=[],p)=>list.reduce((best,l)=>!best||hypot(l.x-p.x,l.z-p.z)<hypot(best.x-p.x,best.z-p.z)?l:best,null)?.name;
function setStart(l){mobileControls?.release();if(started)cph?.teleported?.();peopleInteraction?.reset(world);marketShop?.reset();gullEncounter.reset();birds?.clearEncounter();cameraTransition=null;impacts.reset();crowd?.reset();finale.reset();startPoint=l;{const at=city?.id==='copenhagen'&&START_SPOTS[l.name]||l; /* a start whose car stands back from its place (landmarks.js) */car=makeCar(at.x,at.z,at.heading??(l.name==='Senate Square'?0:-Math.PI/2+.17));}if(city?.era===1760){car.front=3.3;car.back=3;} /* the coach and horses are 6.3 m: the horses' heads went into walls */car.distance=distance;if(travel)travel.reset(car,world);else travel=new PlayerTravel(car,world,{cars:()=>[...staticCars,...trafficCars,...(parkedCars&&car&&travel?.mode==='walk'?parkedCars.sources(car.x,car.z,KERB_CARS):NO_CARS),...(buses?.rideSources&&travel?.mode==='walk'?buses.rideSources():NO_CARS) /* a standing bus (bus-rides.js) */] /* on foot: the cars parked at the kerb within reach too */,rides:()=>[...(knockables?.rideSources||[]),...(cyclists?.rideSources||[]),...(npcScooters?.rideSources||[]),...(boatRides&&car&&travel?.mode==='walk'?boatRides.sources(car.x,car.z):NO_CARS) /* the boats moored along the quay (boat-rides.js) */,...(rackRides&&car&&travel?.mode==='walk'?rackRides(car.x,car.z,RACK_RIDES):NO_CARS)] /* on foot: the bicycles in the racks round the walker ("make it so you can steal bikes", Daniel, 26 Dec 2026) */,obstacles:travelObstacles});peopleInteraction??=new PeopleInteraction(world,{context:()=>({cityName:city.name,era:city.era,landmarks:data?.landmarks||[]}),voiceEnabled:sound,figureOf:p=>streetLife?.figureOf?.(p)});playerCars.sync(travel);focus.set(car.x,0,car.z);cameraHeading=car.heading;tramSim?.reset(car);buses?.reset(car,tramSim?.obstacles);if(mobility){mobility.externalBodies=transitBodies();mobility.reset(car);}npcScooters?.reset(car);roadblock?.reset();police?.reset();marketLife?.reset();universityLife?.reset();terminalLife?.reset();$('district-label').textContent=(l.district||city.name||'').toUpperCase();carGroup.position.set(car.x,.1+groundAt(car.x,car.z),car.z);carGroup.rotation.y=car.heading;if(ready)updateTiles().catch(handleTileError);drawMinimap();}
const aborted=e=>e?.name==='AbortError'||/abort/i.test(e?.message||''); // a download cancelled on purpose (the player jumped away), not a failure
function handleTileError(e){if(aborted(e))return;console.error(e);if(!document.body.classList.contains('booting'))toast('Some scenery could not load. Nearby streets will retry.');} // not over the welcome card
const touchScreen=matchMedia('(pointer:coarse)').matches; // phones and tablets: no keyboard, so the HUD and touch buttons stay on
if(touchScreen)TILE_LOD.building=Math.min(TILE_LOD.building,95); // phones: houses keep their detailed fronts to 95 m, not 140 (383,000 of a 2.1M-triangle frame at Nyhavn were detailed houses; a real phone was laggy). Fewer walkers (150 of 300) and riders (36 of 64) for the same reason.
if(touchScreen){document.body.classList.remove('clean-capture');document.body.classList.add('touch');}
keys.gentle=touchScreen; // touch driving pulls softer, tops out at 90 km/h and steers in slower (physics.js driveStep)
// Work that can wait until the player is in the city: run `fn` `ms` after the start (at once if already started).
const startQueue=[];function afterStart(ms,fn){if(started)setTimeout(fn,ms);else startQueue.push([ms,fn]);}
function start(){if(!ready)return;if(previewing){startAfterPreview=true;return;}const above=overviewOn;if(above)leaveOverview(true);holdDraw=above?0:2; /* the tap's answer (card fading, HUD) is painted before the first full 3D frame: that frame took ~1 s and counted as the tap's delay (INP) */if(touchScreen&&!document.fullscreenElement&&!CINEMATIC){const full=()=>document.documentElement.requestFullscreen?.({navigationUI:'hide'}),later=()=>addEventListener('pointerup',()=>{if(!document.fullscreenElement)full()?.catch?.(()=>{});},{once:true,capture:true});if(navigator.userActivation?.isActive===false)later();else full()?.catch?.(later);} /* no tap behind it (the era switch): not asked at all, which only logged a refusal */ /* phones: the browser bars took a fifth of a landscape screen (Android; iOS has no page fullscreen). Started without a tap (the era switch reloads and starts by itself) it is refused: the first tap in play asks again */if(!sound&&!CINEMATIC&&city?.id?.startsWith('copenhagen')){let on=true;try{on=localStorage.getItem('cph-sound')!=='0';}catch{}if(on)$('sound-btn').click();}started=true;track('start',{lang:currentLang()});touchTucks.showAll();if(!CINEMATIC&&!/[?&]clean\b/.test(location.search)){let hide=!touchScreen;try{const v=localStorage.getItem('hud-hidden');if(v!==null&&!touchScreen)hide=v==='1';}catch{}document.body.classList.toggle('clean-capture',hide);} /* H (extra HUD) remembered between visits */for(const [ms,fn] of startQueue.splice(0))setTimeout(fn,ms);setTimeout(()=>prefetchOtherEra(),20000);paused=false;document.body.classList.add('driving');setTimeout(()=>{try{localStorage.removeItem('boot-pending');}catch{}},20000); /* 20 s of play: this start was fine (crashedLastStart) */loadingScreen.enter();carGroup.visible=true;marker.visible=false;/* how to drive: the first of the one-time prompts (prompts.js), in the frame's UI tick */$('world').focus();}
function focusWorldControls(){if(started&&!paused&&!mapOpen&&!police?.busted&&!gameIsStopped())$('world').focus({preventScroll:true});}
let bigMap=null,wantedHinted=false,eraSure=0;
// The start from above (start-overview.js, 2026-12-22): once the city has loaded, the welcome card stands beside the whole
// city seen from the air, and a click or tap on it picks the street to start in. What is drawn then: the far city's
// stand-in houses, all of them (farStart 0: none cut out round the camera), on a map of the city's own polygons laid just
// over the ground, with the water left open for the sea; the fog pushed out past the map's far corner. Let's explore
// flies the camera down to the car (a camera transition of 2.2 s) while fog and far plane come back to the street's.
const OVERVIEW_FOG=[2600,11000];let overview=null,overviewGround=null,overviewOn=false,overviewLanding=false;
// The map, painted into a canvas of `size` points for the square of ground `span` metres wide round (cx, cz). The whole
// city once (createOverviewGround), and again for the part in view whenever the view comes near (overviewDetail): the
// whole city in 2048 points is 2.7 m a point, and from near the streets, the trees and the shadows were a blur
// (Daniel, of the start on a computer: "still looks cheap, very cheap").
function paintOverviewMap(c,mask,cx,cz,span){
 const ctx=c.getContext('2d'),s=c.width/span,all=span>=mapView.size*.95,x0=cx-span/2-110,z0=cz-span/2-110,x1=cx+span/2+110,z1=cz+span/2+110; // 110 m more: a tall house's shadow reaches in from outside
 const seen=all?()=>true:b=>!(b.bbox[2]<x0||b.bbox[0]>x1||b.bbox[3]<z0||b.bbox[1]>z1);
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#bdbbab';ctx.fillRect(0,0,c.width,c.height);ctx.setTransform(s,0,0,s,c.width/2-cx*s,c.height/2-cz*s);
 const path=b=>{ctx.beginPath();for(const r of b.rings){r.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}};
 const fill=(items,color)=>{ctx.fillStyle=color;for(const b of items)if(seen(b)){path(b);ctx.fill('evenodd');}};
 // the water as on a map (the sea itself is near black from straight above), with a pale quay line round it
 ctx.strokeStyle='#dddacd';ctx.lineWidth=Math.max(1.2,Math.min(3.2,1.6/s));ctx.lineJoin='round';for(const b of data.water)if(seen(b)){path(b);ctx.stroke();}
 fill(data.water,'#7a9dab');drawLakeMap(ctx,'#7a9dab');
 fill(overviewGreens??=data.parks.filter(p=>/Nurm|Mets|Pensas|Niit/.test(p.kind)),'#9cb086');fill(data.pavement,'#cbc7b9');fill(data.roads,'#8b8c8f');
 // Each house's shadow lies on the map, as long as the house is tall and away from the sun of the look the game starts
 // in: the one thing that makes a stand-in read as a house on ground. A wall's shadow is the strip its foot sweeps out
 // along the shadow; all the strips of a house are the whole of its shadow outside its own walls. Drawn solid into a
 // mask of their own with the trees' shadows, then laid over the map once at 34%: where shadows overlap they are no darker.
 const sx=sun.position.x-sun.target.position.x,sy=sun.position.y-sun.target.position.y,sz=sun.position.z-sun.target.position.z,flat=hypot(sx,sz)||1,reach=Math.min(1.6,flat/Math.max(1,sy)),ux=-sx/flat,uz=-sz/flat;
 mask.width=c.width;mask.height=c.height;const m=mask.getContext('2d');m.setTransform(ctx.getTransform());m.fillStyle='#10141c';
 for(const b of data.buildings){if(!seen(b)||undrawnFootprint(b))continue;const len=(b.height>2?Math.min(60,b.height):12)*reach,dx=ux*len,dz=uz*len;m.beginPath();
  for(const r of b.rings)for(let i=1;i<r.length;i++){const a=r[i-1],e=r[i];
   if((e[0]-a[0])*dz-(e[1]-a[1])*dx>0){m.moveTo(a[0],a[1]);m.lineTo(e[0],e[1]);m.lineTo(e[0]+dx,e[1]+dz);m.lineTo(a[0]+dx,a[1]+dz);}else{m.moveTo(a[0],a[1]);m.lineTo(a[0]+dx,a[1]+dz);m.lineTo(e[0]+dx,e[1]+dz);m.lineTo(e[0],e[1]);}m.closePath();} // every strip wound the same way, so together they are their union
  m.fill('nonzero');}
 const crowns=data.trees||[],crown=tr=>Math.max(2.2,Math.min(5,(tr.height||9)*.3)),near=tr=>all||tr.p[0]>x0&&tr.p[0]<x1&&tr.p[1]>z0&&tr.p[1]<z1;
 for(const tr of crowns)if(near(tr)){const r=crown(tr),d=(tr.height||9)*reach*.55;m.beginPath();m.ellipse(tr.p[0]+ux*d,tr.p[1]+uz*d,r*1.05,r*.9,Math.atan2(uz,ux),0,6.2832);m.fill();}
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=.34;ctx.drawImage(mask,0,0);ctx.restore();
 // the trees: a crown each, darker on the side away from the sun, a lighter top where there are points enough to show it
 ctx.fillStyle='#62805a';for(const tr of crowns)if(near(tr)){ctx.beginPath();ctx.arc(tr.p[0]+ux*.9,tr.p[1]+uz*.9,crown(tr),0,6.2832);ctx.fill();}
 ctx.fillStyle='#83a274';for(const tr of crowns)if(near(tr)){ctx.beginPath();ctx.arc(tr.p[0],tr.p[1],crown(tr)*.86,0,6.2832);ctx.fill();}
 if(s>1.2){ctx.fillStyle='#98b388';for(const tr of crowns)if(near(tr)){const r=crown(tr);ctx.beginPath();ctx.arc(tr.p[0]-ux*r*.28,tr.p[1]-uz*r*.28,r*.45,0,6.2832);ctx.fill();}}
 fill(data.buildings,'#8a847c'); // a house's own ground: what shows where no stand-in stands, and in its yard
}
let overviewGreens=null,overviewDetail=null;
function createOverviewGround(){
 const c=document.createElement('canvas');c.width=c.height=2048;const mask=document.createElement('canvas'); // the whole city: 2.7 m a point. Freed when the drive starts
 paintOverviewMap(c,mask,mapView.cx,mapView.cz,mapView.size);
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(mapView.size,mapView.size).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:texture}));
 mesh.name='Overview map';mesh.position.set(mapView.cx,.6,mapView.cz);mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.visible=false;mesh.renderOrder=-1;scene.add(mesh);
 // The sharp map for the part in view: its own canvas (the mask is shared), a square laid a hand over the whole city's,
 // moved and repainted by sharpenOverview; hidden and freed with the whole city's map.
 const dc=document.createElement('canvas');dc.width=dc.height=PHONE?1536:2048;const dt=new THREE.CanvasTexture(dc);dt.colorSpace=THREE.SRGBColorSpace;dt.anisotropy=texture.anisotropy;
 const sharp=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:dt,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 sharp.name='Overview map, the part in view';sharp.visible=false;sharp.matrixAutoUpdate=false;scene.add(sharp);
 overviewDetail={canvas:dc,mask,texture:dt,mesh:sharp,have:null,moved:-1,still:0,painted:0};
 return mesh;
}
// Called every frame from above: when the view has come near enough for the whole city's map to be coarse (under 62%
// of the map across), and has stood still for a moment (or 0.4 s have gone by since the last repaint), the part in
// view is painted afresh. Only what lies in it is drawn: a few milliseconds from near, 0.1 to 0.2 s for a third of the city.
function sharpenOverview(now){
 const d=overviewDetail;if(!d||!overview)return;const want=groundView(camera);
 if(!want||want.span>mapView.size*.62){d.mesh.visible=false;d.have=null;return;}
 if(detailServes(d.have,want))return;
 if(overview.moved!==d.moved){d.moved=overview.moved;d.still=now;}
 if(now-d.still<120&&now-d.painted<400)return;
 paintOverviewMap(d.canvas,d.mask,want.cx,want.cz,want.span);d.texture.needsUpdate=true;d.have=want;d.painted=now;
 d.mesh.position.set(want.cx,.9,want.cz);d.mesh.scale.set(want.span,1,want.span);d.mesh.updateMatrix();d.mesh.visible=true;
}
function enterOverview(){
 if(overviewOn||started||CINEMATIC||captureMode||FIXED||!data?.landmarks?.length)return;
 $('intro').classList.add('choosing'); // first: the card's shape while choosing decides where the city is framed beside it
 const t0=performance.now();overviewGround??=createOverviewGround();const t1=performance.now();
 overview??=createStartOverview({element:$('world'),camera,bounds:{cx:mapView.cx,cz:mapView.cz,half:Math.min(RADIUS,mapView.size/2),extent:(mapView.size-200)/2},start:startPoint,onPick:pickFromAbove,labelLayer:$('overview-labels'),
  card:()=>{const r=$('intro').getBoundingClientRect(),w=innerWidth,h=innerHeight;return r.width>w*.7?[0,r.height/h/2]:[(r.left+r.width/2<w/2?1:-1)*r.width/w/2,0];},
  covered:(x,y)=>{const r=$('intro').getBoundingClientRect();return x>r.left-50&&x<r.right+50&&y>r.top&&y<r.bottom+36;}}); // card: how far the welcome card pushes the middle of the free picture, as shares of its width and height
 overview.setLabels(data.landmarks,l=>{if(previewing&&startPicker.selected===l)return;startPicker.set(l);overview.lookAt(l.x,l.z);previewStart(l);});
 overviewOn=true;overview.enter();overviewGround.visible=true;farStart.value=0;farAbove.value=1;farCityNow?.();if(farCity)farCity.visible=true;
 if(!FIXED)renderer.setPixelRatio(Math.min(devicePixelRatio,2)); // from above the picture is light to draw and all edges: twice the points a side (a phone in play runs at 1 to 1.5). Back to the street's own at the start
 bootArtEl?.classList.add('aside');console.info('Start overview: map',Math.round(t1-t0),'ms, the rest of the far city',Math.round(performance.now()-t1),'ms');
}
// From above only the far city's stand-in houses, the houses with no model, the drawn map and the sky are drawn: one
// look for the whole city (the modelled tiles round the start were a patch of real roofs in a field of plain ones), and
// a tenth of the draw calls. Everything else is hidden: the tiles, the street's life, trees, furniture, the sea and
// the terrain under the map. Hidden for the draw alone, each frame (the frame's own code shows and hides tiles, cars
// and the rest as it always does, and is left to); all of it is back at once when the flight down begins.
const overviewHidden=[];
function overviewUnder(on){
 if(on){const up=new Set();for(let o=farCity;o;o=o.parent)up.add(o);const hide=o=>{if(o.visible){o.visible=false;overviewHidden.push(o);}};
  for(const top of scene.children)if(!up.has(top)&&top!==overviewGround&&top!==overviewDetail?.mesh&&!top.isLight&&top!==sun.target&&top.name!=='sky'&&top!==edgeHaze)hide(top);
  const real=aboveReal?.shown?new Set(loadedTiles.values()):null; // near enough that every house in view is a modelled one: the tiles are drawn (realFromAbove)
  for(const o of farCity?.parent?.children||[])if(o!==farCity&&o.name!=='Unmodelled houses'&&!real?.has(o))hide(o);
 }else if(overviewHidden.length){for(const o of overviewHidden)o.visible=true;overviewHidden.length=0;}
}
// The real houses from above, when the view is near (2026-12-23). Daniel, of the view brought close on his phone: "it
// still looks cheap from above.. sorry": every house a box with a roof guessed from its outline, the big ones flat
// slabs. The city model is drawn there instead, as it is from the street. Only when every house in the picture's lower
// four fifths lies within the tiles' reach of the point looked at (ABOVE_REAL.reach: from above they load that far),
// so the picture never shows real roofs in a field of stand-ins: the first try of 22 Dec did, and was taken out.
// The focus follows the view (the tiles load and let go as on a drive), the stand-ins give way up to where every tile
// is in (farStart, round farAt), and the tiles are kept at their merged shells: one draw each, no fronts built for a
// view that sees roofs. Wider than that, or until the tiles are in, the view is the stand-ins as before.
const ABOVE_REAL={reach:PHONE?560:700,enter:.93,settle:25,every:350};let aboveReal=null; // reach: how far round the point looked at the tiles are loaded and drawn from above (in play: 430 m loaded, 550 m drawn); a phone holds as many tiles on a drive
function realFromAbove(now){
 const v=roofIndex&&groundView(camera,1),need=v?hypot(Math.max(v.cx-v.box[0],v.box[2]-v.cx),Math.max(v.cz-v.box[1],v.box[3]-v.cz)):Infinity; // the far corner of the view from its middle
 if(!(need<=ABOVE_REAL.reach*(aboveReal?1:ABOVE_REAL.enter))){if(aboveReal){aboveReal=null;farStart.value=0;}return;} // 7% of slack between coming in and going out
 const a=aboveReal??={at:-1e9,shown:false};
 if(hypot(v.cx-focus.x,v.cz-focus.z)>ABOVE_REAL.settle||now-a.at>ABOVE_REAL.every&&!a.complete){focus.set(v.cx,0,v.cz);a.at=now;updateTiles().catch(handleTileError);}
 let r=ABOVE_REAL.reach+10;for(const t of roofIndex.tiles){if(loadedTiles.has(t.file))continue;const d=tileDistance(t);if(d<r)r=d;} // how far round the focus every tile is in
 a.complete=r>=ABOVE_REAL.reach;if(!a.shown&&r>=Math.min(need,ABOVE_REAL.reach-ABOVE_REAL.settle))a.shown=true; // shown once the whole view is real, not tile by tile
 farStart.value=a.shown?Math.max(0,r-6):0;farAt.value.set(focus.x,focus.z);
}
function endOverviewScene(){overviewLanding=false;farStart.value=FAR_START;farAbove.value=0;if(farCity)farCity.visible=!governor.has(3);
 const d=overviewDetail;
 if(started&&overviewGround){scene.remove(overviewGround);overviewGround.material.map.dispose();overviewGround.material.dispose();overviewGround.geometry.dispose();overviewGround=null;overview?.dispose();overview=null;
  if(d){scene.remove(d.mesh);d.texture.dispose();d.mesh.material.dispose();d.mesh.geometry.dispose();d.canvas.width=d.canvas.height=d.mask.width=d.mask.height=0;overviewDetail=null;}}
 else if(overviewGround){overviewGround.visible=false;if(d){d.mesh.visible=false;d.have=null;}}} // in play both maps and their pictures are let go: some 40 MB of graphics memory for a view that does not come back
function leaveOverview(land=false){
 if(!overviewOn)return;overviewOn=false;overview.leave();overviewUnder(false);$('intro').classList.remove('choosing');if(!FIXED)renderer.setPixelRatio(resolution.scale);
 if(aboveReal){aboveReal=null;focus.set(car.x,0,car.z);updateTiles().catch(handleTileError);} // the tiles round the car again, at the street's levels, before the lens is down
 if(land&&chaseCamera){overviewLanding=true;cameraTransition={elapsed:0,duration:2.2,blend:0,position:camera.position.clone(),target:new THREE.Vector3(overview.state.x,0,overview.state.z)};}else endOverviewScene();
}
// Each frame of the flight down: the map gives way to the streets before the lens is near them (it lies 0.6 m over them).
function landFromAbove(){
 if(overviewGround?.visible&&camera.position.y<150){overviewGround.visible=false;if(overviewDetail)overviewDetail.mesh.visible=false;}
 if(!cameraTransition||(cameraTransition.blend||0)>=1)endOverviewScene();
}
// A click or tap on the city: the nearest clear spot in a traffic lane within 160 m (as R finds one), named after its
// street. Within 45 m of a starting point it is that starting point.
function pickFromAbove(x,z){
 if(!overviewOn||!mobility||switchingStart)return;
 const spot=insidePlayable(x,z,8)?clearLaneSpot({x,z},mobility.roads.edges,160):null;
 if(!spot){toast('No street to start in there. Pick a street.');return;}
 const near=data.landmarks.find(l=>hypot(l.x-spot.x,l.z-spot.z)<45),nearest=data.landmarks.reduce((b,l)=>!b||hypot(l.x-spot.x,l.z-spot.z)<hypot(b.x-spot.x,b.z-spot.z)?l:b,null);
 const dest=near||{name:world.roads.at(spot.x,spot.z)?.name||nearest?.name||city.name,id:nearest?.id||nearest?.name,district:city.name,x:spot.x,z:spot.z,heading:spot.heading,picked:true}; // id: the address names the nearest starting point (a picked spot has no name of its own to come back to)
 startPicker.set(dest);overview.lookAt(dest.x,dest.z);previewStart(dest);
}
async function travelTo(l){ /* big map: jump to a named place */
 if(switchingStart||!ready)return;if(police?.level>0){toast('Lose the police first.');return;} // no map hop out of a chase
 switchingStart=true;toast(`Travelling to ${l.name}…`);
 try{await extensionStreamer.ensureStart(l);const near=roofIndex.tiles.filter(t=>tileDistance(t,l)<430).sort((a,b)=>tileDistance(a,l)-tileDistance(b,l));
  await Promise.all([surfaceStreamer.ensure(l,{radius:SURFACE_ENSURE}),pool(near,4,t=>loadRoof(t,l))]);if(police?.busted)return;if(police?.level>0){toast('Lose the police first.');return;} /* arrested or wanted while the tiles loaded: no jump out of it */setStart(l);history.replaceState(null,'',startUrl(location,city,l));if(!started)start();}
 catch(e){handleTileError(e);}finally{switchingStart=false;}
}
function showDialog(id){if(!ready||police?.busted)return;
 if(id==='map-dialog'&&bigMap&&started){peopleInteraction?.close();mobileControls?.release();keys.clear();mapOpen=true;bigMap.open(city.name,()=>{mapOpen=!!document.querySelector('dialog[open]');$('world').focus();});return;}peopleInteraction?.close();mobileControls?.release();keys.clear();$(id).showModal();mapOpen=true;if(id==='map-dialog')drawCityMap();}
function closeDialogs(){if($('map-dialog').open)startVisitVersion++;document.querySelectorAll('dialog[open]').forEach(d=>d.close());mapOpen=!!document.querySelector('dialog[open]');mobileControls?.release();keys.clear();focusWorldControls();}
function setPaused(value){if(value)peopleInteraction?.close();if(!started||mapOpen||police?.busted)return;if(paused&&!value)settle(1500);paused=value;mobileControls?.release();keys.clear();$('pause-overlay').hidden=!paused;if(!paused)focusWorldControls();else $('resume-btn').focus({preventScroll:true});}
// The pause card is modal: Tab and Shift+Tab cycle its own buttons and links (they reached the top bar and menus behind it).
window.addEventListener('keydown',e=>{if(e.key!=='Tab'||!paused||$('pause-overlay').hidden)return;const f=[...$('pause-overlay').querySelectorAll('button,a[href],input,select,[tabindex]:not([tabindex="-1"])')].filter(n=>!n.disabled&&n.getClientRects().length);e.preventDefault();if(!f.length)return;const i=f.indexOf(document.activeElement);f[e.shiftKey?(i<=0?f.length-1:i-1):(i<0||i===f.length-1?0:i+1)].focus();},true);
function setBusted(active){
 // The arrest starts with a short cinematic (finale.cameraPose); the end screen appears when finale.cinematicStep says so.
 if(!active)$('busted-overlay').hidden=true;document.body.classList.toggle('busted',active);mobileControls?.release();keys.clear();
 for(const el of document.querySelectorAll('.topbar,.dashboard,.right-tools,#touch-controls,#touch-aux,#travel-controls'))el.inert=active;
 if(active){track('busted');gullEncounter.reset();birds?.clearEncounter();paused=false;$('pause-overlay').hidden=true;if(travel?.mode==='car'&&mobility&&carSamples(car).some(([x,z])=>(world.collisionBuildings||world.buildings).at(x,z))){const p=clearLaneSpot();if(p){Object.assign(car,{x:p.x,z:p.z,heading:p.heading,speed:0,steer:0});settleOnGround(car);}} /* caught wedged into a house: the scene (and Continue) play out on the road, not with the car and camera inside a wall */roadblock?.startArrest(car);finale.arrest({car,police,knockables});}else{roadblock?.clearArrest();$('busted-overlay').classList.remove('live');finale.dismiss();$('world').focus();}
}
function reset(){if(!ready)return;setBusted(false);setStart(startPoint);toast('Back on the road.');}
// R while driving (and the touch menu's reset): the car goes back on the road right here, GTA style, not to the start.
// The nearest lane spot within 60 m, the lane facing the car's own way preferred (start-placement.js laneStart, as
// the starting points are placed: body on the carriageway clear of kerbs and islands, room ahead, off junctions), also
// clear of buildings, kiosks, parked cars, water, street furniture and traffic; there the car stands upright, stopped
// and repaired. With no such spot in reach it is the old reset to the starting point, which R still is on foot or a ride.
let laneSurfaces=null,laneSurfaceCount=-1;
// The nearest clear spot in a traffic lane (no house, water, object or vehicle on it), or null: R's recovery, and the arrest scene.
const EDGE_ROOM=12; // metres a reset or a picked start keeps from the edge of the playable area: room to pull away and turn
function clearLaneSpot(from=car,edges=mobility.roads.edges,reach=60){ /* from, edges: the era arrival asks before the car and traffic exist; reach: a pick from above looks further */
 const count=data.roads.length+data.pavement.length;if(count!==laneSurfaceCount){laneSurfaces=startSurfaces(data.roads,city.era===1760?data.pavement.filter(p=>p.kind!=='Jalankulkualue'):data.pavement);laneSurfaceCount=count;} // map extensions add streets as they stream in. 1760: the cobbled town areas (Jalankulkualue, one of 2.2 km2) lie under every street and the coach drives on them: as kerbs they left R a lane spot at 52 of 150 places (147 without)
 const solid=(x,z)=>laneSurfaces.blocked.at(x,z)||world.buildings.at(x,z)||world.collisionBuildings?.at(x,z)||!world.roads.at(x,z)&&inWaterPolygons(world.water,x,z); /* collisionBuildings: 1760's landmarks are solid only there */
 const bodies=[...travelObstacles(),...(travel?.parkedBodies()||[]),...(parkedCars?.near(from.x,from.z,70)||[])].map(v=>({x:v.x,z:v.z,heading:v.heading||0,hl:v.hl??v.halfLength??2.36,hw:v.hw??v.halfWidth??.98}));
 const p=laneStart({x:from.x,z:from.z,heading:from.heading},edges,{drive:laneSurfaces.drive,blocked:{at:solid}},{reach,step:2,tries:400,accept:q=>insidePlayable(q.x,q.z,EDGE_ROOM)&&!world.objects?.overlap(q)&&!bodies.some(b=>boxesOverlap(carBox(q,.6),b))}); /* EDGE_ROOM: not at the map's edge, where the car cannot move (physics.js stops it 3 m inside) */ // a few ms; capped so a dense block never stalls a frame
 return p;
}
function recoverCar(){
 if(!ready)return;
 // On foot or on a ride, R brings the car: to the nearest clear lane spot beside the player, parked. It was the reset to the
 // starting point, the player with it ("there is no way to call the car to you ... if you press R you teleport to the beginning", Daniel, 25 Dec 2026).
 if(travel&&travel.mode!=='car'&&mobility&&travel.car&&travel.car!==travel.actor){
  if(police?.level>0){toast('Lose the police first.');return;}
  const p=clearLaneSpot(travel.actor,undefined,45);if(!p){toast('No clear lane nearby for the car.');return;}
  if(Math.hypot(travel.car.x-travel.actor.x,travel.car.z-travel.actor.z)<Math.hypot(p.x-travel.actor.x,p.z-travel.actor.z)+2){toast(city?.era===1760?'Your coach is right there.':'Your car is right there.');return;} /* it already stands nearer than the nearest lane spot: R sent it 19 m off from 8 m away */
  Object.assign(travel.car,{x:p.x,z:p.z,heading:p.heading,speed:0,steer:0});settleOnGround(travel.car);playerCars.sync(travel);toast(city?.era===1760?'Your coach is here.':'Your car is here.');return;}
 if(travel?.mode!=='car'||!mobility){if(police?.level>0){toast('Lose the police first.');return;}reset();return;} // on foot R went back to the start point and cleared the chase
 const p=clearLaneSpot();
 if(!p){if(police?.level>0){toast('No clear lane nearby. Lose the police first.');return;}reset();return;} // the start-point reset also cleared the chase
 cameraTransition={elapsed:0,position:camera.position.clone(),target:camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()),6)}; // a short glide, not a cut
 Object.assign(car,{x:p.x,z:p.z,heading:p.heading,speed:0,steer:0});settleOnGround(car);repairCar();
 cameraHeading=driveCamera.heading=car.heading;driveCamera.shake=0;driveCamera.lastSpeed=0;
 toast(city?.era===1760?'Coach recovered.':'Car recovered.');
}
// BUSTED screen: Continue (Enter/Esc) respawns on the spot — wanted cleared, car repaired, police gone and
// any tram boxing the car in removed; Restart (R) is a clean restart at the chosen starting point.
function repairCar(){if(!car)return;for(const c of new Set([car,travel?.car,travel?.homeCar].filter(Boolean))){c.flat=0;c.damage=0;c.damageZones={front:0,rear:0,left:0,right:0};c.damageVersion=(c.damageVersion||0)+1;}impacts.reset();} // on foot, car is the walker: the parked car is repaired too
function restart(){if(!ready)return;setBusted(false);knockables?.resetAll();distance=0;setStart(startPoint);toast(`Back on the road at ${startPoint.name}.`);}
function continueDriving(){if(!ready)return;roadblock?.standDown();police?.reset();finale.resume();repairCar();tramSim?.clearAround(car);setBusted(false);toast('Back on the road — wanted level cleared.');}
$('busted-restart').addEventListener('click',restart);$('busted-continue').addEventListener('click',continueDriving);
function zoom(delta){if(overviewOn)return; /* the wheel belongs to the view from above there: zooming in on the city also ran the chase camera in to its closest, and the drive began with the car filling the screen (Daniel, 2026-12-22: "on computer, the car is way too close to the screen") */desiredSpan=THREE.MathUtils.clamp(desiredSpan+delta*.35,36,240);}
// Phones have no K: a tap on the saga card (out, not tucked) opens its treasure map, when it has one.
document.addEventListener('click',e=>{const sg=e.target.closest?.('#cph-saga');if(!sg||!touchScreen||!started||paused||mapOpen||police?.busted||sg.classList.contains('tucked'))return;if(/map/i.test(sg.querySelector('.cph-kick')?.textContent||''))cph?.key('KeyK');});
document.addEventListener('click',e=>{if(!e.target.closest?.('#cph-card-hint,#cph-postcard')||!cph?.photo||!started||paused||mapOpen||police?.busted)return;const d=camera.getWorldDirection(new THREE.Vector3());cph.photo({dir:[d.x,d.z],snap:snapPhoto});}); // touch: the Postcard button (the hint, hidden on phones, was the button before; N on a keyboard)
$('start-btn').addEventListener('click',start);$('map-btn').addEventListener('click',()=>showDialog('map-dialog'));$('minimap-btn').addEventListener('click',()=>showDialog('map-dialog'));$('help-btn').addEventListener('click',()=>showDialog('help-dialog'));$('sources-btn').addEventListener('click',()=>showDialog('sources-dialog'));$('zoom-in').addEventListener('click',()=>zoom(-40));$('zoom-out').addEventListener('click',()=>zoom(40));$('resume-btn').addEventListener('click',()=>setPaused(false));
$('start-btn').addEventListener('click',()=>{if(!paused)$('pause-overlay').hidden=true;}); // start() called while paused sets paused=false: the card stayed up over the running game (the 59th helper, ship 260)
// Share in the pause card and the phone menu: the plain game link.
function shareGame(e){const b=e?.currentTarget;shareOut({text:GAME_LINE,url:SITE}).then(how=>{if(how!=='cancelled')track('share',{what:'game',how});const said=shareSaid(how,SITE);if(!said)return;if(b){b.textContent=how==='copied'?'Link copied':'gtcopenhagen.com';setTimeout(()=>{b.textContent='Share the game';},2500);} /* the pause card covers the toast: its own button says it */else toast(said,{ms:how==='failed'?9000:0});});}
$('pause-share').addEventListener('click',shareGame);
$('view-label').textContent='Drive';$('view-btn').title='C: cycle Drive, Follow and High cameras · Hold Q/E to look left/right';
function cycleCamera(){if(chaseCamera){chaseCamera=false;highCamera=false;}else if(!highCamera)highCamera=true;else {chaseCamera=true;highCamera=false;}$('view-label').textContent=chaseCamera?'Drive':highCamera?'High':'Follow';}
$('view-btn').addEventListener('click',cycleCamera);
document.querySelectorAll('.close-btn,.dialog-drive').forEach(b=>b.addEventListener('click',closeDialogs));
for(const dialog of document.querySelectorAll('dialog')){
 let backdropPointer=null;
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
 dialog.addEventListener('pointerdown',e=>{backdropPointer=outside(e)?e.pointerId:null;});
 dialog.addEventListener('pointercancel',()=>{backdropPointer=null;});
 dialog.addEventListener('click',e=>{
  const dismiss=backdropPointer!==null&&(e.pointerId===undefined||e.pointerId===backdropPointer)&&outside(e);
  backdropPointer=null;if(dismiss)dialog.close();
 });
 dialog.addEventListener('close',()=>{
  backdropPointer=null;if(dialog.id==='map-dialog')startVisitVersion++;
  mapOpen=!!document.querySelector('dialog[open]');mobileControls?.release();keys.clear();
  focusWorldControls();
 });
}
window.addEventListener('keyup',e=>{if(e.code==='KeyB')soundscape?.horn(false);});
window.addEventListener('blur',()=>soundscape?.horn(false));document.addEventListener('visibilitychange',()=>soundscape?.horn(false));
window.addEventListener('keydown',e=>{
 const pick=startPicker&&pickerStep(e.code,{ready:ready&&!gameIsStopped(),started,blocked:mapOpen||!!police?.busted});
 if(pick){e.preventDefault();if(!e.repeat)startPicker.step(pick);return;} // before the start ←/→ choose the place; afterwards they steer
 if(police?.busted&&finale.ended&&e.code==='KeyR'&&!e.repeat){e.preventDefault();restart();return;} // the BUSTED screen focuses its Continue button: R never got past the button check below
 if(['KeyJ','KeyK'].includes(e.code)&&cph?.blocking?.()&&cph.key(e.code)){e.preventDefault();return;} // journal / treasure map close with their own key even after a click inside them
 // A HUD button keeps focus after a click (or Tab): game keys go back to the world instead of being swallowed.
 if(e.code!=='Escape'&&e.target.closest?.('button,a,summary,input,select,textarea,[contenteditable="true"]')){
  const hud=started&&!paused&&!mapOpen&&!police?.busted&&!cph?.blocking?.()&&!e.target.closest('dialog,input,select,textarea,[contenteditable="true"]');
  const pauseKey=paused&&started&&e.target.id==='resume-btn'&&/^Key[PHV]$/.test(e.code); // the pause card focuses its button: its own keys (FPS, HUD, capture) still work, and the button keeps the focus
  if(!pauseKey){if(!(hud&&/^(Key[A-Z]|Arrow|Space|Shift)/.test(e.code)))return;
  e.target.blur?.();focusWorldControls();}}
 if(e.code==='Tab'&&started&&!paused&&!mapOpen&&!police?.busted&&!cph?.blocking?.()&&!peopleInteraction?.session){e.preventDefault();return;} // Tab moved focus onto the top bar and the keys stopped steering
 if(e.metaKey||e.ctrlKey){if(e.code.startsWith('Meta'))keys.clear();return;} // browser shortcuts (Cmd+A, Ctrl+R): macOS sends no keyup for keys let go under Cmd
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&!mapOpen)e.preventDefault();
 if(e.repeat){if(started&&!paused&&!mapOpen&&!police?.busted&&/^(Key[WASD]|Arrow|Space|Shift)/.test(e.code))keys.add(e.code);return;} // a key still held after unpausing (its first press was dropped) drives again on its repeat
 if(police?.busted){if(finale.ended&&e.code==='Tab')return;e.preventDefault();if(!finale.ended)return;if(e.code==='Enter'||e.code==='Escape')continueDriving();else if(e.code==='KeyR')restart();return;} // BUSTED screen: Enter/Esc continue, R restarts; Tab moves between its two buttons (the HUD is inert)
 if(!started){if(!ready)return;if(e.code==='Enter'){e.preventDefault();start();return;}if(e.code==='KeyY'&&city?.id?.startsWith('copenhagen')){e.preventDefault();eraJump();return;} /* the welcome card says Press Y */if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;}
 if(e.code==='Escape'&&cph?.blocking?.()&&cph.key(e.code)){e.preventDefault();if(paused&&started)setPaused(false);return;} // paused on top of the journal (the tab was hidden with it open): one Esc closes both, not one each
 if(e.code==='Escape'){if(marketShop?.close()){refreshMarketUI();return;}if(peopleInteraction?.close())return;if(!mapOpen)setPaused(!paused);return;}
 if(mapOpen)return;
 if(paused&&!['KeyG','KeyP','KeyH','KeyV'].includes(e.code))return; // paused: no recover, era jump, map or camera underneath the pause card
 if(cph&&started&&cph.key(e.code)){e.preventDefault();return;}
 if(e.code==='KeyY'&&started&&city?.id?.startsWith('copenhagen')){e.preventDefault();eraJump();return;}
 if(e.code==='KeyL'&&started&&radio){e.preventDefault();tuneRadio(e.shiftKey?-1:1);return;} // car radio: next station (Shift: back)
 if(e.code==='KeyF'||e.code==='Enter'&&started){e.preventDefault();if(!paused)interactTravel();return;}
 if(e.code==='KeyG'){e.preventDefault();if(!talkToPerson()&&started&&!paused&&travel?.mode!=='walk')toast(city?.era===1760?`Step down (${keyLabel('F')}) to greet someone.`:`Get out (${keyLabel('F')}) to talk to someone.`);return;} // G was also the FPS meter: a G in the car toggled it
 if(e.code==='KeyP'){e.preventDefault();toast(fpsMeter.toggle()?'FPS meter on (P to hide)':'FPS meter off');return;}
 if(e.code==='KeyE'&&!paused&&canTalk()&&(marketShop?.intent()||gullEncounter.snapshot().phase==='chase'&&marketShop?.hand?.item.encounter==='gulls')){e.preventDefault();marketAction();return;} // otherwise E keeps looking right
 if(marketShop?.open&&/^(Digit|Numpad)[1-9]$/.test(e.code)){e.preventDefault();const item=marketShop.menu()[Number(e.code.at(-1))-1];if(item)buyAtStall(item.id);return;}
 if(e.code==='KeyB'){soundscape?.horn(true);return;}
 if(e.code==='KeyU'&&city?.id?.startsWith('copenhagen')){const on=setMusic();toast((on?'Music on (U)':'Music off (U)')+(on&&!sound?' · the sound is off':''));return;}
 if(e.code==='KeyN'&&cph?.photo){e.preventDefault();const d=camera.getWorldDirection(new THREE.Vector3());cph.photo({dir:[d.x,d.z],snap:snapPhoto});return;}
 if(e.code==='KeyM'){showDialog('map-dialog');return;}
 if(e.code==='KeyR'){recoverCar();return;}
 if(e.code==='KeyC'){cycleCamera();return;}
 if(e.code==='KeyT'){look.cycle();toast(look.label);return;}
 if(e.code==='KeyH'){
  const hidden=document.body.classList.toggle('clean-capture');try{localStorage.setItem('hud-hidden',hidden?'1':'0');}catch{}
  return;
 }
 if(e.code==='KeyV'){ // video capture mode: fixed full resolution, no impact shake
  captureMode=!captureMode;
  if(captureMode?resolution.lock(Math.min(devicePixelRatio,2)):resolution.unlock())renderer.setPixelRatio(resolution.scale);
  toast(captureMode?'Capture mode on: full resolution, no camera shake (V to leave)':'Capture mode off');
  updateCaptureBadge();
  return;
 }
 if(e.code==='Equal'||e.code==='NumpadAdd')zoom(-40);if(e.code==='Minus'||e.code==='NumpadSubtract')zoom(40);
 if(!started&&ready&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))start();
 if(!paused)keys.add(e.code);
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code.startsWith('Meta'))keys.clear();});window.addEventListener('blur',()=>{keys.clear();if(!perfOverlay&&!CINEMATIC&&!BACKGROUND)setPaused(true);}); // ?perf: no pause on blur, so a screenshot tool can be opened mid-stall
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!BACKGROUND){keys.clear();setPaused(true);}}); // perf mode keeps the blur off, not this
// Hidden tab or locked phone: frames stop, so the engine hum, city bed and radio would play on at their last level.
document.addEventListener('visibilitychange',()=>{if(document.hidden){audioContext?.suspend?.().catch?.(()=>{});radio?.update(10,{on:false});}else if(sound&&!(started&&paused))audioContext?.resume?.().catch?.(()=>{});}); /* back to a paused game: the context stays asleep until the key or tap that resumes play (below), so the engine and music frozen at their driving level do not blare under the pause card while they fade */
// iOS suspends audio when the app is backgrounded or a call comes in ('interrupted'), and a context created outside a
// tap starts suspended: the next touch or key brings it back (the sound button only toggles).
for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{if(sound&&audioContext&&audioContext.state!=='running')audioContext.resume().catch(()=>{});},{capture:true,passive:true});
$('world').addEventListener('wheel',e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*22);},{passive:false});
$('sound-btn').addEventListener('click',async()=>{sound=!sound;peopleInteraction?.setVoiceEnabled(sound);if(sound&&!audioContext){audioContext=new AudioContext();oscillator=audioContext.createOscillator();gain=audioContext.createGain();oscillator.type='triangle';gain.gain.value=0;oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start();}if(sound&&!soundscape&&city?.id?.startsWith('copenhagen')){soundscape=createSoundscape(audioContext,{era:city.era});soundscape.music(musicChoice);}try{localStorage.setItem('cph-sound',sound?'1':'0');}catch{}if(!sound)audioContext?.suspend().catch(()=>{}); /* muted: the oscillators and noise loops stop working too */if(sound)await audioContext.resume().catch(()=>{}); /* a refused resume only means silence, never a stopped game */$('sound-btn').setAttribute('aria-label',sound?'Mute sound':'Enable sound');$('sound-btn').title=sound?'Mute sound':'Enable sound';$('sound-btn').querySelector('.mute-slash').hidden=sound;});
// After a HUD action, the next movement/interaction key belongs to the game.
for(const id of ['view-btn','look-btn','sound-btn','zoom-in','zoom-out'])$(id).addEventListener('click',focusWorldControls);
// Music on/off: U and the phone Menu. Off silences the game's own music and switches the radio off; on brings back
// the station you had. Works with the sound off too (a soundscape made later starts with the choice).
let musicChoice=(()=>{try{return localStorage.getItem('cph-music')!=='0';}catch{return true;}})(),stationBeforeMute=(()=>{try{return +localStorage.getItem('cph-music-station')||0;}catch{return 0;}})(); // kept over a reload: Music on after one brought the game music back but not the radio
const musicOn=()=>musicChoice||!!radio?.station;
// Footfalls for the soundscape (travelRenderer.steps(), taken every frame) and whether the foot is on a lawn or in a wood:
// the mapped parks (as the trees' ground, above), off the roads and pavements.
let stepGround=null;
function soundSteps(){const s=travelRenderer.steps();if(!s.count||!car||!world)return s;if(stepGround?.data!==data)stepGround={data,soft:new SpatialIndex((data?.parks||[]).filter(p=>/Nurmikko|Kenttä|Metsä/.test(p.kind)&&p.rings?.[0]?.length>3))};
 s.grass=!!stepGround.soft.at(car.x,car.z)&&!world.roads.at(car.x,car.z)&&!world.pavement?.at(car.x,car.z);return s;}
function setMusic(on=!musicOn()){musicChoice=on;soundscape?.music(on);try{localStorage.setItem('cph-music',on?'1':'0');}catch{}if(radio){if(!on&&radio.station){stationBeforeMute=radio.station;try{localStorage.setItem('cph-music-station',String(stationBeforeMute));}catch{}radio.set(0);storeStation(0);}else if(on&&!radio.station&&stationBeforeMute){radio.set(stationBeforeMute);storeStation(stationBeforeMute);}}return on;}
// Car radio: L (Shift+L back), the top-bar button, or a click or tap on the now-playing card (on touch screens the only way).
// Every change, Radio off included, is remembered for the next drive.
function tuneRadio(step=1){if(!radio)return;radio.next(step);storeStation(radio.station);if(!sound)toast('Turn the sound on to hear the radio');}
function flashRadio(){const c=$('radio-now');c.classList.remove('flash');void c.offsetWidth;c.classList.add('flash');} // restarts the card's glow
for(const id of ['radio-btn','radio-now'])$(id).addEventListener('click',()=>{tuneRadio();focusWorldControls();});

// Gamepad: held inputs go into `keys` as the keyboard's and the thumb slider's do; a button acts as the key it stands for.
const padKey=(code,target=window)=>{target.dispatchEvent(new KeyboardEvent('keydown',{code,key:code,bubbles:true,cancelable:true}));target.dispatchEvent(new KeyboardEvent('keyup',{code,key:code,bubbles:true}));};
function padUse(on){if(padInUse()===on)return;document.body.classList.toggle('gamepad',on);swapPadLabels(document,on);} // hints name pad buttons while the pad is the last thing used
for(const type of ['keydown','pointerdown'])window.addEventListener(type,e=>{if(e.isTrusted)padUse(false);},true);
const PAD_ARROWS={Up:'ArrowUp',Down:'ArrowDown',Left:'ArrowLeft',Right:'ArrowRight'};
function padTap(name){
 const dlg=document.querySelector('dialog[open]'),el=document.activeElement;
 if(dlg){ // the map, help, the phone menu: B or Start closes it, the D-pad and A work what is in it
  if(name==='B'||name==='Start')closeDialogs();
  else if(name==='A'){if(dlg.contains(el)&&el.closest('button,a,summary'))el.click();else padKey('Enter',dlg.contains(el)?el:dlg);}
  else if(PAD_ARROWS[name])padKey(PAD_ARROWS[name],dlg.contains(el)?el:dlg);
  return;}
 if(!started){if(name==='A'||name==='Start')$('start-btn').click();else if(name==='Down')padKey('KeyY');else if(name==='Left'||name==='Right')padKey(PAD_ARROWS[name]);return;}
 if(police?.busted){if(['A','B','Start'].includes(name))padKey('Enter');return;}
 if(name==='Start'){padKey('Escape');return;} // pause and resume; closes a saga card, the journal or a conversation first, as Esc does
 if(paused){if(name==='A'||name==='B')setPaused(false);return;}
 const reading=cph?.blocking?.()||$('cph-paper'),session=peopleInteraction?.session;
 if(name==='B'){padKey(reading||session||marketShop?.open?'Escape':'KeyN');return;} // B backs out; in play it takes the postcard
 if(reading){if(name==='A')padKey('Enter');else if(PAD_KEYS[name])padKey(PAD_KEYS[name]);return;}
 if(session&&['A','Up','Down'].includes(name)){const o=[...document.querySelectorAll('.people-chat-options button')],i=o.indexOf(el);if(name==='A'&&i>=0)el.click();else o[name==='Up'?Math.max(0,i-1):Math.min(o.length-1,i+1)]?.focus();return;} // replies: D-pad picks, A says it
 if(PAD_KEYS[name])padKey(PAD_KEYS[name]);
}
const gamepad=createGamepad({keys,tap:padTap,use:padUse,walk:()=>travel?.mode==='walk',active:()=>ready&&started&&!paused&&!mapOpen&&!police?.busted&&!cph?.blocking?.()});
const prompts=createPrompts({storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},show:toast});
function promptState(){
 let target=null;if(cph&&car)for(const t of cph.minimapTargets())if(!t.small){const d=hypot(t.p[0]-car.x,t.p[1]-car.z);if(target===null||d<target)target=d;}
 return {started:started&&!cinematic&&!captureMode,busy:paused||mapOpen||!!police?.busted||!!police?.level||!!cph?.blocking?.()||cph?.timed?.()==='race'||!!peopleInteraction?.session||!!$('cph-paper'), /* never over a race (its countdown), a conversation or a chase */
  toast:$('toast').classList.contains('visible'),device:padInUse()?'pad':touchScreen?'touch':'keys',era:city?.era,mode:travel?.mode,speed:car?.speed||0,target,person:!!peopleInteraction?.snapshot()?.nearby,delivered:cph?.delivered?.()||0,canEra:!$('era-btn').hidden&&!cph?.timed?.()};
}
mobileControls=createMobileControls({
 keys,
 canPlay:()=>ready&&started&&!paused&&!mapOpen&&!police?.busted&&!gameIsStopped(),
 onMenuChange:()=>{mapOpen=!!document.querySelector('dialog[open]');if(mapOpen)peopleInteraction?.close();keys.clear();keys.tilt=0;},
 actions:{
  map:()=>showDialog('map-dialog'),camera:cycleCamera,
  weather:()=>{look.cycle();toast(look.label);},sound:()=>$('sound-btn').click(),music:()=>setMusic(),musicOn,hasMusic:()=>!!city?.id?.startsWith('copenhagen'),
  help:()=>showDialog('help-dialog'),share:()=>shareGame(),reset:recoverCar,journal:()=>cph?.key('KeyJ'),hasJournal:()=>!!cph,quitRace:()=>cph?.key('KeyX'),racing:()=>!!cph?.debug?.()?.race, /* phones have no J or X key */sources:()=>showDialog('sources-dialog'),era:()=>$('era-btn').click(), // phones have no top bar: the Menu carries the time travel
 },
 notify:toast,
});

// Overlapping surfaces: prefer one that carries a street name (OSM splits streets into many pieces).
function streetAt(index,x,z){let unnamed=null;for(const p of index.near(x,z)){const b=p.bbox;if(x<b[0]||x>b[2]||z<b[1]||z>b[3]||!pointInPolygon(x,z,p.rings))continue;if(p.name)return p.name;unnamed??=p;}return unnamed?'':null;}
function currentLocation(){
 return describeLocation({car,street:streetAt(world.roads,car.x,car.z)||streetAt(world.pavement,car.x,car.z),
  cameraPosition:camera.position.toArray(),cameraDirection:camera.getWorldDirection(new THREE.Vector3()).toArray(),fov:camera.fov,origin:data.originGK25});
}
function updateHUD(now){
 touchDocks.update(now);
 const wanted=police?.snapshot();$('wanted').hidden=!started||!wanted?.level;
 $('wanted').classList.toggle('searching',wanted?.status==='SEARCHING');$('wanted').classList.toggle('seen',!!wanted?.seen);
 if(wanted?.level){$('wanted-stars').innerHTML='<span class="on">★</span>'.repeat(wanted.level)+'<span class="off">★</span>'.repeat(5-wanted.level);$('wanted-stars').setAttribute('aria-label',`${wanted.level} of 5 wanted stars`);$('wanted-status').textContent=wanted.bustProgress?`BEING ARRESTED · ${wanted.bustSeconds}s`:wanted.status==='SEARCHING'?'SEARCHING — STAY OUT OF SIGHT':`POLICE PURSUIT · ${wanted.units.length} UNIT${wanted.units.length===1?'':'S'}`;}
 if(!car)return;
 const driving=travel?.mode==='car';
 const speed=displayedSpeedKmh(car.speed);$('speed').title='Game-style indicated speed: 70% of world speed';$('gear').textContent=city?.era===1760?(car.speed<-.2?'BACKING UP':speed>1?'ON THE ROAD':'HORSES AT REST'):car.speed<-.2?'REVERSE':speed>1?'DRIVING':'PARKED & READY';$('distance').textContent=(car.distance/1000).toFixed(2);
 const road=world.roads.at(car.x,car.z),pave=world.pavement.at(car.x,car.z);$('street').textContent=road?.name||pave?.name||'Off the beaten path';
 if(car.damage>.02)$('gear').textContent=`DAMAGE ${Math.round(car.damage*100)}% · R TO RECOVER`;
 if(!driving){$('gear').textContent=TRAVEL_MODES[travel.mode].label.toUpperCase();$('speed').title='Speed in kilometres per hour';}
 {const coach=city?.era===1760&&driving,g=$('coach-gait');if(g){if(g.hidden===coach)g.hidden=!coach;if(coach){const k=speed>60?4:speed>45?3:speed>25?2:speed>1?1:0,pace=['At rest','Walk','Trot','Canter','Gallop'][k];if(english($('coach-pace'))!==pace){$('coach-pace').textContent=pace;g.querySelectorAll('.coach-gait-shoes i').forEach((e,i)=>e.classList.toggle('on',i<k));}}}} // 1760: the horses' pace instead of a speedometer
 let nearest=data.landmarks[0],best=Infinity;for(const l of data.landmarks){const d=hypot(l.x-car.x,l.z-car.z);if(d<best){best=d;nearest=l;}}$('district-label').textContent=nearest.district.toUpperCase();
 if(areaLabel){const caption=document.querySelector('.minimap-caption')?.firstChild,text=`${areaLabel(car.x,car.z,now)} `;if(caption&&caption.textContent!==text)caption.textContent=text;}
 const location=currentLocation();locationReadout.update(location);
 $('coordinates').textContent=`${location.coordinates.latitude.toFixed(6)}° N · ${location.coordinates.longitude.toFixed(6)}° E`;
 drawMinimap(true); /* the map layer: labels, route, police (it slides every frame from the render loop) */
 if(mapOpen&&$('map-dialog').open)drawCityMap();
}
// ?cinematic: a shot can switch today's seasonal decorations (seasons.js) mid-run, show the radio card tuning through the
// stations, or start a saga (banner, red beam and route) without saving it.
let seasonSwitch=null;
async function switchSeason(name){
 if(city?.id!=='copenhagen'||!world||(seasonal?.season||null)===(name||null))return;const mine=seasonSwitch={};
 const cd=seasonCafes&&await seasonCafes;if(seasonSwitch!==mine)return;
 if(seasonal){seasonal.dispose?.();cityModel.remove(seasonal.group);seasonal.group.traverse(o=>{if(o.isMesh||o.isPoints)o.geometry?.dispose();});seasonal=null;}
 if(name){seasonal=createSeasonalDecor(name,{avoid:hotdogItems(),buildings:data.buildings,world,places:squares(data.landmarks),cafes:cd?.tables||[],walks:data.pavement||[],pumpkins:blenderLoads&&name==='halloween'?await blenderLoads.pumpkins():null,trees:data.trees||[]});cityModel.add(seasonal.group);seasonSolids();}
}
function cineHud(kind,on,shot){
 if(kind==='radio'){cineRadio=on&&!!radio;clearInterval(cineRadioTimer);if(cineRadio){const tune=()=>{radio.next(1);if(!radio.station)radio.next(1);};tune();cineRadioTimer=setInterval(tune,1500);}}
 if(kind==='quest'){if(on){camera.layers.enable(1);cph?.trailer?.saga(shot?.saga);}else{camera.layers.disable(1);cph?.trailer?.end();}}
}
// Everything the trailer's self-driving car must not drive through (cine-drive.js keeps behind it): traffic, buses, trams,
// police, parked rides, and people within a few metres. {x, z, heading, speed, hl, hw}: centre, half length and width.
function cineObstacles(hero){
 const out=[],coach=city?.era===1760;if(!hero)return out;
 for(const c of mobility?.cars||[])if(c.edge!==null&&c.edge!==undefined&&!c.playerTaken&&Number.isFinite(c.x))out.push({x:c.x,z:c.z,heading:c.heading||0,speed:c.speed||0,hl:coach?COACH_HALF_LENGTH:2.3,hw:coach?COACH_HALF_WIDTH:1});
 for(const b of buses?.bodies||[])out.push(b);
 for(const o of [...(tramSim?.obstacles||[]),...(police?.obstacles||[])])if(Number.isFinite(o.x))out.push({x:o.x,z:o.z,heading:o.heading||0,speed:o.speed||0,hl:o.hl??2.4,hw:o.hw??1.1});
 for(const p of travel?.parkedBodies?.()||[])if(Number.isFinite(p.x))out.push({x:p.x,z:p.z,heading:p.heading||0,speed:0,hl:p.hl,hw:p.hw});
 for(const p of mobility?.people||[])if(p.edge!==null&&p.edge!==undefined&&Math.abs(p.x-hero.x)<25&&Math.abs(p.z-hero.z)<25)out.push({x:p.x,z:p.z,heading:p.heading||0,speed:0,hl:.35,hw:.35,near:7});
 return out;
}
// Lists rebuilt every physics step (people, the vehicles each system avoids): refilled in place instead of new spread
// arrays every step (a dozen a step, the main source of per-frame garbage on phones). Each call site has its own.
const SCRATCH={people:[],riders:[],hitCars:[],tram:[],bus:[],ext:[],npc:[],police:[],kerb:[],still:{}};
function fillList(out,...lists){out.length=0;for(const l of lists)if(l)for(let i=0;i<l.length;i++)out.push(l[i]);return out;}
const kerbCarsNearUnits=out=>{out.length=0;if(parkedCars&&police)for(const u of police.units)if(!u.parked)parkedCars.near(u.x,u.z,8,out);return out;}; // the kerb-parked cars within 8 m of each police unit (all a step or a passing offset can reach): units passing a queue on the kerb side drove through them
function frame(now){
 if(gameIsStopped())return;
 if(!fixedCall){if(!bgCall)requestAnimationFrame(frame);if(FIXED){fixedNow=now;if(cinematic?.phase==='play')return;}if(!bgCall&&started&&pacer.skip(now))return;} /* ?fixed: while a shot plays, only the capture script advances the world */frameNow=now;
 const cpu0=performance.now(),frameMs=fixedCall?1000/FIXED:lastTime?now-lastTime:0;fpsMeter?.tick(frameMs);perfOverlay?.tick(frameMs,now);const steps=fixedCall?[1/FIXED]:simulationSteps(lastTime?(now-lastTime)/1000:0),dt=steps.reduce((a,b)=>a+b,0);if(!fixedCall)lastTime=now;
 // A saga card, treasure map or the journal is read with the world held (their timers, traffic, the car) and the keys let go.
 const reading=!!(cph?.blocking?.()&&!cinematic);if(reading!==wasReading){wasReading=reading;if(reading){keys.clear();keys.tilt=0;}}
 mobileControls.update({started,paused,mapOpen:mapOpen||reading,busted:!!police?.busted,mode:travel?.mode||'car',speed:car?.speed||0});
 gamepad.poll(); // after the touch controls: off a phone they let the steering go every frame
 if(ready)peopleInteraction.update(dt,car,nearbyPeople(),{enabled:canTalk()});
 if(ready&&marketShop){marketShop.update(paused||mapOpen?0:dt,car,{enabled:canTalk()});for(const m of marketShop.drainMessages())marketUI.say(m);}
 if(cinematic){if(paused)setPaused(false);if(!started)start();cinematic.update(Math.min(.5,frameMs/1000));} // wall-clock pacing; the trailer never waits on a pause or a start-point preview. Before the car model is placed (below): placed after it, the car was drawn a frame behind the camera that tracked it and shook whenever frame times varied
 if(ready&&!overviewOn&&!paused&&!mapOpen&&!reading&&!police?.busted){ // not while the start is chosen from above: nothing of the street is drawn then, and its traffic need not move
  camera.updateMatrixWorld();trafficFrustum.setFromProjectionMatrix(trafficProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  mobility.visibilityTest=trafficInView;if(buses)buses.simulation.visibilityTest=trafficInView;if(cyclists)cyclists.visibilityTest=trafficInView; /* riders re-spawn only out of sight */
  for(const step of steps){
   impacts.step(step,world);crowd?.step(step);let before=null;const driving=travel.mode==='car',parked=travel.parked(),people=fillList(SCRATCH.people,mobility.people,detailPeople,squarePeople);
   if(started&&cinematic?.driving)before={...car}; /* the trailer's car drives itself (cinematic.js) and hits nothing */
   else if(started){
    const previous=before={...car},r=driving?driveStep(car,keys,step,world):travel.step(keys,step,travelObstacles());
    {const pressing=driving&&['KeyW','ArrowUp','KeyS','ArrowDown'].some(k=>keys.has(k)),stuck=stuckWatch.update(pressing,car.x,car.z,step); /* wedged: offer the reset (R / Menu) right away */
     if(!driving&&footWatch.update(travel.mode==='walk'&&['KeyW','ArrowUp','KeyS','ArrowDown'].some(k=>keys.has(k)),car.x,car.z,step)){if(travel.squeeze(travelObstacles()))toast('Squeezed through.');footWatch.clear();} /* on foot there was no way out from between a car, a railing and a queue */
     mobileControls?.setStuck(stuck);if(stuck&&!stuckHinted&&!touchScreen){toast('Stuck? Press R to get back on the road.');stuckHinted=true;}if(!pressing)stuckHinted=false;}
    if(r.splash&&now-lastToast>1500){toast('In the water. Swim to the bank to climb out, or up to a boat.');lastToast=now;} // a jump at the water's edge (player-travel.js SWIM)
    if(r.crashed){car=travel.actor;playerCars.sync(travel);if(now-lastToast>1500){toast(r.crashed>5?'Ouch. That was a hard fall.':touchScreen?'You came off. Tap the ride button to get back on.':'You came off. Press Enter to get back on.');lastToast=now;}}
    police.observeDriving(previous,car,step,{driving});
    const parkedHit=driving&&parked.find(p=>sweptContact(previous,car,p));
    if(parkedHit&&shoveRide(parkedHit,previous,car,q=>!travelCollision(q,parkedHit.travelMode,world,parked,[parkedHit]))){car.speed*=SHOVE.keeps;} /* the player's own bicycle or kick scooter gives way to the car (it held the car for 22 s by Nørreport's fourth roof, 27 Dec 2026) */
    else if(parkedHit){Object.assign(car,{x:previous.x,z:previous.z,heading:previous.heading,speed:0});impacts.damage(car,Math.abs(previous.speed),'vehicle');police.report(parkedHit.travelMode==='car'?'vehicle':'property',`parked:${parkedHit.id}`,Math.abs(previous.speed));}
    knockables?.step(step,driving?car:Object.assign(SCRATCH.still,car,{speed:0}),world);
    {const hit=parkedCars?.step(step,driving?car:null,world);if(hit>2.5&&driving){impacts.damage(car,hit,'vehicle');police.report('property',`parked-car:${parkedCars.lastHit()}`,hit);}}
    if(driving){
     police.observe(previous,car,mobility.cars,[]);
     {const riders=SCRATCH.riders;riders.length=0;for(const c of cyclists.riders)if(!c.playerTaken&&(c.deckY!=null)===(car.deckY!=null))riders.push(c); /* a rider up on a raised deck is out of a car's way */for(const c of npcScooters.riders)riders.push(c);
      impacts.collide(previous,car,people,riders,fillList(SCRATCH.hitCars,mobility.cars,police.obstacles),police);}
     if(r.collision==='building'){impacts.damage(car,Math.abs(previous.speed),'building');finale.buildingImpact({...car,speed:previous.speed},Math.abs(previous.speed),world,police);}
     else if(r.scrape>=2){impacts.damage(car,r.scrape,'building');finale.buildingImpact({...car,speed:r.scrape},r.scrape,world,police);} /* slid along a wall (physics.js): the speed that went into it still counts */
    }else if(!r.crashed){const h=travel.hitPeople(previous,people,impacts,{police,obstacles:travelObstacles()});
     if(h?.fell){car=travel.actor;playerCars.sync(travel);toast(h.fell>5?'Ouch. You hit someone and went flying.':touchScreen?'You hit someone and came off. Tap the ride button to get back on.':`You hit someone and came off. Press ${keyLabel('Enter')} to get back on.`);lastToast=now;}else if(h?.bumped&&now-lastToast>6000){toast('Sorry!');lastToast=now;}}
    distance=car.distance;
    if(r.collision&&now-lastToast>2200&&r.collision!==lastBump){lastBump=r.collision;if(r.collision==='boundary')showEdgeInvite();if(r.collision==='water')toast(travel.mode==='walk'?'Jump to go in for a swim.':'The water is best enjoyed from the shore.');lastToast=now;}else if(!r.collision&&now-lastToast>8000)lastBump=null; // once per wall, not every 2 s while pushing into it
   }
   const beforeTransitImpact=Math.abs(car.speed);
   tramSim.step(step,car,fillList(SCRATCH.tram,mobility.cars,buses?.obstacles,police.obstacles,parked));
   buses?.step(step,car,fillList(SCRATCH.bus,mobility.cars,tramSim.obstacles,police.obstacles,parked));
   if(started&&driving&&beforeTransitImpact>=2&&car.speed===0){impacts.damage(car,beforeTransitImpact,'transit');finale.transitImpact(car,beforeTransitImpact,tramSim.trams,police);}
   {const sim=buses?.simulation,hit=sim?.knockSpeed||0;if(hit){sim.knockSpeed=0;if(started&&driving&&car.speed!==0){impacts.damage(car,hit,'transit');finale.transitImpact(car,hit,tramSim.trams,police);}}} // a bus shoved off its route (bus-simulation.js knockBus): the player drives on, and the crash still counts
   mobility.externalObstacles=fillList(SCRATCH.ext,impacts.obstacles(),tramSim.obstacles,buses?.obstacles,police.obstacles,parked);mobility.externalBodies=transitBodies();mobility.externalVehicles=police.units;
   mobility.step(step,car);angryDrivers.update(step,mobility.time,car);cyclists.step(step,car);marketLife.update(step,car);universityLife.update(step,car);terminalLife.update(step,car);
   npcScooters.step(step,car,{people,vehicles:fillList(SCRATCH.npc,mobility.cars,tramSim.obstacles,buses?.obstacles,police.obstacles,parked),impacts});
   if(started)police.step(step,car,fillList(SCRATCH.police,mobility.cars,mobility.people,detailPeople,tramSim.obstacles,buses?.obstacles,parked,kerbCarsNearUnits(SCRATCH.kerb))); /* parked: the cars and rides the player has left (as trams, buses and traffic get them): units drove through them; and the kerb-parked cars by each unit */
   finale.step(step,car,{police,tramSim,knockables,started:started&&driving});
   roadblock?.step(step,car,before,{started:started&&driving,knockables,onBurst:()=>finale.offence('roadblock','Drove into a police roadblock')});
   if(police.busted){setBusted(true);break;}
  }
  knockables?.update(car);for(const r of rangedProps)r(car);streetLife.update(dt,car);tramRenderer.update(car);cyclistRenderer.update(car);npcScooterRenderer.update(car,dt);policeRenderer.update(dt);roadblock?.update(dt,car);
  if(police.level&&!wantedHinted){wantedHinted=true;let seen=false;try{seen=!!localStorage.getItem('wanted-hint');localStorage.setItem('wanted-hint','1');}catch{}if(!seen){const n=police.level;police.message=null;toast(`${n} star${n>1?'s':''}: the police are after you. Get out of their sight to lose them.`,{important:true,ms:7000});}} // the first stars ever: what they mean (police.js clears them once no unit has seen you for a while)
  if(police.message){toast(police.message);police.message=null;}
  if(cph&&car)cph.update(peopleInteraction?.session?0:dt,car,travel.mode, /* job, saga and race clocks hold while you're in a conversation */{running:started,cinematic:!!cinematic,view:camera});if(carriage&&car){carriage.userData.update(travel.mode==='car'?car.speed||0:0,dt);if(travel.mode==='car'&&car.halfLength!==COACH_HALF_LENGTH){car.halfLength=COACH_HALF_LENGTH;car.halfWidth=COACH_HALF_WIDTH;}} /* on foot, car is the walker: the parked team stands. The coach and pair is 6.8 m long: with a car's 4.7 m box the horses walked through people (and walkers stepped aside for a car) */coaches?.update(groundAt,dt,camera.position.z!==undefined?{x:camera.position.x,z:camera.position.z}:null);parkedCars?.update(car);seasonal?.update(dt,car);boats?.update(dt,car);harbourBath?.update(dt,car);landmarks?.update(dt);trains?.update(dt);cafeGuests?.update(dt,car);stationPeople?.update(dt,car);shopPeople?.update(dt,car);periodLife?.update(dt,car);parkGeese?.update(dt,car);
 }else if(ready&&police?.busted){policeRenderer.update(dt);roadblock?.update(dt,car);if(finale.cinematicStep(dt,roadblock?.playing)){$('busted-overlay').classList.toggle('live',!!roadblock?.active);$('busted-overlay').hidden=false;$('busted-continue').focus();}} // arrest cinematic: strobes keep flashing, then the end screen
 if(car){
   speedometer.update(car,dt,{mode:travel.mode});
   travel.advanceTransition(paused||mapOpen?0:dt);if(car&&now-forgotAt>2000){forgotAt=now;travel.forgetFar(car.x,car.z);}playerCars.sync(travel,dt);const vehicle=travel.car;
   treeFocus.value.set(car.x,car.z);
   treeFade.value=chaseCamera&&started?0:1;
   surfaceNow=world?surfaceDetailAt(world,car.x,car.z):surfaceNow;rumbleNow=rumbleFor(travel.mode==='car'&&started&&!paused&&!mapOpen&&!cinematic?.driving?surfaceNow.surface:'asphalt',travel.mode==='car'?car.speed:0,paused||mapOpen?0:dt,roadRumble,surfaceNow.roughness);
   const slope=groundPose(vehicle.x,vehicle.z,vehicle.heading,vehicle.front>2.3?2.2:1.4,.8); /* the 1760 coach and pair reach 3.3 m ahead: pitched over 1.4 m their horses ran into the rampart banks */ // terrain: wheels on the ground, body pitched and rolled with the slope
   carGroup.position.set(vehicle.x,.12+rumbleNow.bob+slope.y,vehicle.z);carGroup.rotation.y=vehicle.heading;carGroup.rotation.x=rumbleNow.pitch+slope.pitch;
   carGroup.rotation.z=(started?-vehicle.steer*Math.min(Math.abs(vehicle.speed)*.002,.04):0)+rumbleNow.roll+slope.roll;
   animateVehicle(carGroup,vehicle.speed,vehicle.steer,paused||mapOpen?0:dt,keys.has('Space')||keys.has('KeyS')||keys.has('ArrowDown'));
   for(const w of carGroup.userData.wheels)w.pivot.scale.y=vehicle.flat?.7:1;if(vehicle.flat)carGroup.position.y-=.08; // shredded tyres: squashed wheels, car sits on its rims
   marker.position.set(car.x,.14+(car.deckY??groundAt(car.x,car.z)),car.z);marker.material.opacity=started?.18:.4;
   // Drive-camera feel (src/driving-camera.js): springy heading lag, Q/E look, roll, speed FOV and impact shake.
   driveCamera.heading=cameraHeading;const cam=stepDriveCamera(driveCamera,car,dt,{lookTarget:keys.has('KeyQ')?1.4:keys.has('KeyE')?-1.4:0,drive:chaseCamera&&started,maxSpeed:PLAYER_MAX_SPEED,rumble:{bob:(rumbleNow.cameraBob||0)*(captureMode?.6:1),roll:(rumbleNow.cameraRoll||0)*(captureMode?.6:1)}}); // camera gets its own gentle sway, not the body's jiggle
   // A hard knock is felt in the hand too (phones that can: Android): a 25-60 ms buzz when the camera's impact shake starts.
   if(PHONE&&started&&!paused&&driveCamera.shake>shakeWas+.1&&!matchMedia('(prefers-reduced-motion:reduce)').matches)try{navigator.vibrate?.(Math.round(20+driveCamera.shake*40));}catch{}
   shakeWas=driveCamera.shake;
   cameraHeading=driveCamera.heading;cameraLook=cam.look;cameraFov=cam.fov;cameraRoll=cam.roll;cameraShake=captureMode?[0,0,0]:cam.offset;cameraRumble=cam.rumble; // capture mode keeps 60% cobble rumble, no impact shake
   const ahead=started?11+Math.abs(car.speed)*.5:0;
   const target=new THREE.Vector3(car.x-Math.sin(cameraHeading)*ahead,0,car.z-Math.cos(cameraHeading)*ahead);
   focus.lerp(target,1-Math.exp(-dt*5));
 }
 viewSpan+=(desiredSpan-viewSpan)*(1-Math.exp(-dt*7));resizeCamera();
 const heading=started?cameraHeading:0,height=viewSpan*(highCamera?.85:.64),behind=viewSpan*(highCamera?.40:.70);
 if((chaseCamera||travel?.mode==='walk'&&!!shopRooms.at(travel.actor.x,travel.actor.z))&&started){
  const pose=(travel.mode==='car'?drivingCameraPose:travelCameraPose)(travel.viewActor(),cameraHeading,viewSpan,cameraLook,travel.mode==='car'?withBodies(world.driveCameraBuildings||world.cameraBuildings,tallBehind(travel.viewActor())) /* a bus right behind is a wall to the boom (driving-camera.js) */:world.travelCameraBuildings,camera.aspect,travel.mode==='car'&&travel.car?.visual?.type==='bus'?BUS_RIG /* a bus the player took: further back and higher */:city?.id==='copenhagen'&&camera.aspect>=1?LOW_RIG:undefined); // today's Copenhagen: the low chase rig (the 1760 coach is too tall for it; on an upright phone the car would fill the screen's width)
  if(cameraTransition){cameraTransition.elapsed+=paused||mapOpen?0:dt;const t=Math.min(1,cameraTransition.elapsed/(cameraTransition.duration||.5)),blend=t*t*(3-2*t);cameraTransition.blend=blend;pose.position=pose.position.map((v,i)=>cameraTransition.position.getComponent(i)+(v-cameraTransition.position.getComponent(i))*blend);pose.target=pose.target.map((v,i)=>cameraTransition.target.getComponent(i)+(v-cameraTransition.target.getComponent(i))*blend);if(t===1)cameraTransition=null;}
  camera.position.set(pose.position[0]+cameraShake[0]+cameraRumble[0],pose.position[1]+cameraShake[1]+cameraRumble[1],pose.position[2]+cameraShake[2]+cameraRumble[2]);camera.lookAt(...pose.target);camera.rotateZ(cameraRoll);{const n=pose.near||CAMERA_NEAR;if(camera.near!==n){camera.near=n;camera.updateProjectionMatrix();}} /* on foot pressed on a wall: a nearer near plane (travelCameraPose) */
 }else if(started&&car){if(camera.near!==CAMERA_NEAR){camera.near=CAMERA_NEAR;camera.updateProjectionMatrix();}const pose=overviewCameraPose(car,heading,viewSpan,highCamera,travel?.mode==='walk'?world.travelCameraBuildings:null); /* on foot the Follow camera stays out of the houses (driving-camera.js) */camera.position.set(...pose.position);camera.lookAt(...pose.target);
 }else if(overviewOn){overview.update(dt,startPicker?.selected||startPoint);sharpenOverview(now);realFromAbove(now);} // the city from above while a start is chosen (start-overview.js): it places the camera itself
 else{camera.position.set(focus.x+Math.sin(heading)*behind,height,focus.z+Math.cos(heading)*behind);camera.lookAt(focus);}
 if(overviewLanding)landFromAbove();
 trimDraws(now);
 {const progs=renderer.info.programs;if(progs&&progs.length!==keptPrograms){for(const pr of progs)if(!pr.__kept){pr.__kept=true;pr.usedTimes++;}keptPrograms=progs.length;}} // compiled shaders are never released: a bus sign, a tile or a landmark leaving and coming back no longer recompiles (100-300 ms stall each)
 {shadowTick=(shadowTick+1)%2;renderer.shadowMap.needsUpdate=!shadowsHeld&&(started?(captureMode||resolution.smoothed<40||shadowTick===0):(preShadow++%30===0));} /* while loading: every 30th frame, not every frame while tiles and programs land (a GPU-watchdog risk on phones) */ // every frame (alternating heavy and light frames paced unevenly: 1 then 2 vsyncs); every second frame only below ~25 fps
 if(inspectionCamera){camera.position.set(...inspectionCamera.eye);camera.lookAt(...inspectionCamera.target);}
 {const pose=roadblock?.cameraPose()||finale.cameraPose(car);if(pose){camera.position.set(...pose.position);camera.lookAt(...pose.target);}} // arrest cinematic orbit
 {const far=overviewOn||overviewLanding?9000:(PHONE||governor.has(3))&&!captureMode&&!inspectionCamera&&camera.position.y<60?scene.fog.far+40:1500;if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}} // past the fog's end everything is the fog's colour, yet lawns, quays, lane dashes, rails and street surfaces out to 1.5 km were still drawn (40-60 draw calls of a 300-call frame). On phones, and once the far skyline is given up, the view ends where the fog does
 const wantFov=overviewOn?OVERVIEW.fov:overviewLanding&&cameraTransition?OVERVIEW.fov+(cameraFov-OVERVIEW.fov)*(cameraTransition.blend||0):chaseCamera&&started&&!inspectionCamera?cameraFov:DRIVE_FOV.min;if(camera.fov!==wantFov){camera.fov=wantFov;camera.updateProjectionMatrix();}
 playerCars.setVisible(!inspectionCamera||!!cinematic?.driving);if(CINEMATIC)marker.visible=false;
 {const on=city?.id==='copenhagen'&&(!sun.castShadow||shadowsHeld||!renderer.shadowMap.enabled);if(CAR_SHADOWS.on!==on)CAR_SHADOWS.on=on;} // soft patches under the cars where the sun casts no shadow (car-shadows.js): phones, and the low quality steps
  travelRenderer.update(travel,started&&!paused&&!mapOpen?dt:0,{visible:!inspectionCamera,actorVisible:!police?.busted,hold:marketShop?.holdPose()??null});
  if(ready&&!paused&&!mapOpen&&!police?.busted){
   const birdStep=Math.min(.1,dt); // keep encounter pressure and bird motion on the same clock at low frame rates
   if(started){
    const previousGullPhase=gullEncounter.snapshot().phase;
    applyGullDrop(gullEncounter.update(birdStep,{player:car,hand:marketShop?.hand,gulls:birds?.life.birds||[],foodTarget:heldFoodTarget()}));
    if(previousGullPhase!=='chase'&&gullEncounter.snapshot().phase==='chase'){peopleInteraction?.close();marketShop?.close();}
    announceGulls();
   }
   const encounter=gullEncounter.birdTarget();
   birds?.update(birdStep,{viewer:car,threats:[car],people:[mobility.people,detailPeople],lure:encounter?null:marketShop?.lure(),encounter,safeFlight:safeBirdFlight});
  }
  marketShopRenderer?.update(started&&!paused&&!mapOpen?dt:0,{viewer:car,shop:marketShop,hand:police?.busted?null:travelRenderer.hand(),visible:!inspectionCamera,dropped:gullEncounter.snapshot().dropped});

 {const r=Math.round(heading*200)/200;if(r!==compassShown){compassShown=r;compassSvg??=document.querySelector('.compass svg');compassSvg.style.transform=`rotate(${r}rad)`;}} /* only when it turns */
 fadeOccluders(dt,car,started,chaseCamera,city,camera,occlusionRay,loadedTiles); // src/main-occlusion.js
 // Shadow box and texel snapping follow the active look's sun (weather.js re-applies the same offset below).
 {const sunOffset=look?look.current.sunOffset:new THREE.Vector3(-160,260,160),sf=shadowFrame(sunOffset,{halfWidth:overviewOn||overviewLanding||inspectionCamera||cinematic?.driving?SHADOW_HALF.above:SHADOW_HALF.drive});
  if(Math.abs(sun.shadow.camera.top-sf.halfHeight)>.5||Math.abs(sun.shadow.camera.right-sf.halfWidth)>.5){Object.assign(sun.shadow.camera,{left:-sf.halfWidth,right:sf.halfWidth,top:sf.halfHeight,bottom:-sf.halfHeight});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=sf.normalBias;}
  stableShadowTarget({x:focus.x-Math.sin(cameraHeading)*50,y:groundAt(focus.x,focus.z),z:focus.z-Math.cos(cameraHeading)*50},{width:sf.halfWidth*2,height:sf.halfHeight*2},sun.shadow.mapSize.x,sun.target.position,sunOffset);sun.position.copy(sun.target.position).add(sunOffset);}
 const cp=new THREE.Vector3(0,photoMode?0:65,-31).project(camera);$('cathedral-label').style.left=`${(cp.x*.5+.5)*captureFrame.w}px`;$('cathedral-label').style.top=`${(-cp.y*.5+.5)*captureFrame.h-15}px`;$('cathedral-label').style.opacity=car&&hypot(car.x,car.z+31)<280&&cp.x>-1&&cp.x<1&&cp.y>-.65&&cp.y<.8&&cp.z<1?1:0;
 if(ready&&now-lastUI<=140&&(!touchScreen||now-lastMini>=60)){lastMini=now;drawMinimap();} /* between HUD ticks: slide the minimap with the car every frame */
 if(now-lastUI>140&&ready){prompts.update(Math.min(.5,(now-lastUI)/1000),promptState());updateHUD(now);travelUI.update(travel,{started,paused,mapOpen,busted:police?.busted,hidden:captureMode});peopleUI.update(peopleInteraction?.snapshot(),{hidden:!canTalk()||captureMode||gullEncounter.snapshot().phase==='chase'});refreshMarketUI();noticeGulls();lastUI=now;}
 uploads.step(); // rationed GPU uploads for streamed tiles
 if(ready)speciesTrees?.update(focus,{high:camera.position.y-groundAt(focus.x,focus.z)>22}); // every frame (cheap until the focus moves 8 m): waiting for tile loads made near trees pop in late
 if(now-lastTile>1200&&ready&&!switchingStart){surfaceStreamer?.update(car,{radius:PHONE?600:1000,aheadSeconds:12});if(started)surfaceStreamer?.evictFar(car,PHONE?1000:1700,m=>{if(m){cityModel.remove(m);surfaceMeshes.delete(m);m.geometry.dispose();}}); /* street surfaces far behind are unloaded (they reload on return): memory stayed growing with exploration */extensionStreamer?.update(car);updateTiles().catch(handleTileError);lastTile=now;}
 // The radio plays while you drive today's car with the sound on, and its now-playing card is on screen exactly then.
 const radioOn=!!radio&&sound&&started&&!paused&&!mapOpen&&!police?.busted&&!reading&&travel?.mode==='car'&&city?.id==='copenhagen'; // not over the arrest or a journal/saga card
 {const c=$('radio-now'),shown=radioOn||cineRadio;if(c.hidden===shown){c.hidden=!shown;if(shown)flashRadio();}} /* ?cinematic's radio shot shows the card (silent unless the sound is on) */
 // Sound never stops the game: an audio error (a browser's Web Audio quirk) is logged once and that frame's sound skipped.
 try{
 radio?.update(dt,{on:radioOn}); // getting in announces the station: the card shows what is on
 const feet=soundSteps();if(soundscape)soundscape.update(dt,{steps:feet.count,running:feet.running,grass:feet.grass,enabled:sound&&started&&!paused&&!mapOpen&&!reading&&!(police?.busted&&finale.ended),speed:car?.speed||0,mode:travel?.mode,throttle:keys.has('KeyW')||keys.has('ArrowUp')?1:0,musicOff:!!(radio?.playing||radio?.tuning),rain:WEATHER_UNIFORMS.rain.value});
 if(gain){gain.gain.setTargetAtTime(sound&&started&&travel?.mode==='car'&&!paused&&!mapOpen&&!soundscape?.013:0,audioContext.currentTime,.12);oscillator.frequency.setTargetAtTime(42+Math.abs(car?.speed||0)*5,audioContext.currentTime,.1);}
 policeRenderer?.audio(audioContext,sound&&started&&!paused&&!mapOpen&&(!police?.busted||!finale.ended));
 birds?.audio(audioContext,sound&&started&&!paused&&!mapOpen,car,frameMs/1000);
 }catch(e){if(!audioFault){audioFault=true;console.warn('Sound error (the game carries on):',e);}}
 waterfrontLandmarks?.update(now/1000);
 sea?.update(now/1000);
 skyEnvironment.update(now/1000);
 palaceLife?.update(now/1000,car);
 cityHallFlag?.update(now/1000,car);
 marketScene?.update(now/1000,car);
 stationStreetLife?.update(car,ready&&!paused&&!mapOpen?dt:0);
 // Resize before drawing: changing the pixel ratio clears the canvas, which flashed a blank frame when done after.
 const counted=now>=settleUntil&&!paused&&!mapOpen&&!bgCall; // not just back from elsewhere, and no menu over the picture (settle, above)
 if(started&&!FIXED&&!overviewLanding&&counted){const was=pacer.slow;pacer.record(frameMs,dt);
  // A phone that has just fallen back from 60 fps to 30 gives something up for it, so that the next try at 60 can hold:
  // first the resolution, then the governor's next step. (Held at 30 the frame looks fast enough to both of them: an
  // Android phone sat at 30 with shadows and x1.13, and went back and forth between 30 and 60 as the street got heavier.)
  if(pacer.slow>was&&!captureMode){if(SHARP)sharpener.failed();if(!resolution.cpuBound&&resolution.drop()){renderer.setPixelRatio(resolution.scale);pacer.soon();} /* not the resolution when the processor is the limit: fewer pixels would only blur the picture */else if(governor.step()){console.info('Quality step',governor.level,'for 60 fps');pacer.soon();rememberLevel();}}
  // And the other way: at its full rate, on time and with the processor to spare, a sharper picture is tried.
  else if(SHARP&&!captureMode&&!paused&&!mapOpen&&!cinematic){const move=sharpener.update(dt,{calm:pacer.slow?0:pacer.calm,late:pacer.late,frames:pacer.frames,cpu:cpuShown/pacer.interval});if(move){if(move!=='settled')renderer.setPixelRatio(resolution.scale);pacer.forgive();}}}
 const fromAbove=overviewOn||overviewLanding; // the view from above and the flight down say nothing about how the streets run: no resolution or quality step is taken (or remembered) on their frames
 if(ready&&!FIXED&&!fromAbove&&counted){const was=resolution.scale;if(resolution.update(pacer.effective(frameMs),dt,pacer.effective(lastCpuMs))){renderer.setPixelRatio(resolution.scale);if(SHARP&&!PHONE&&resolution.scale<was)sharpener.failed(was);}} /* a computer's step down: the sharpener hears which scale was too much, so its next try waits */ // last frame's CPU time: CPU-bound frames keep their resolution
 if(ready&&!captureMode&&!FIXED&&!fromAbove&&counted&&governor.update(dt,resolution)){console.info('Quality step',governor.level,'to hold the frame rate');if(PHONE)rememberLevel();}
 look.update(dt,now/1000); // blends the active look and re-applies its sun offset after the shadow target above
 if(!overviewOn)farAt.value.set(camera.position.x,camera.position.z); // the stand-ins' hole is round the lens in play; from above realFromAbove sets it
 {const f=overviewOn?1:overviewLanding?Math.max(0,1-4*(cameraTransition?.blend??1)):0;edgeHaze.visible=f>0;if(f>0){edgeHaze.material.uniforms.uEdgeFade.value=f;edgeHaze.material.uniforms.uEdge.value.set(mapView.cx,mapView.cz,(mapView.size-200)/2);}} // the city's edge fades into the sky from above, and for the first quarter of the flight down
 if(overviewOn||overviewLanding){const b=overviewOn?0:cameraTransition?.blend??1;scene.fog.near=OVERVIEW_FOG[0]+(scene.fog.near-OVERVIEW_FOG[0])*b;scene.fog.far=OVERVIEW_FOG[1]+(scene.fog.far-OVERVIEW_FOG[1])*b;farAbove.value=1-b;} // from above the fog stands past the map's far corner; on the flight down it comes back to the look's own (set just above, every frame)
 flushPeople(scene); // every crowd's instances into the shared person batches (person-model.js)
 const cpu1=performance.now();
 if(HIDE){if(now-hiddenAt>1000){hiddenAt=now;hiddenList=[];scene.traverse(o=>{if(o.name&&HIDE.test(o.name))hiddenList.push(o);});}for(const o of hiddenList)o.visible=false;}
 // Behind the opaque title art (loading and the start card, until the art is set aside) a frame every 400 ms is enough:
 // it still compiles and uploads what appears, without drawing the whole city 60 times a second under a picture.
 const covered=bootArtEl&&document.body.classList.contains('booting')&&!bootArtEl.classList.contains('aside')&&!CINEMATIC;
 if(holdDraw>0)holdDraw--;else if(!skipRender&&(!bgCall||bgDrawOnce())&&!(covered&&now-coveredDrawAt<400)){coveredDrawAt=now;fpsMeter?.begin();ROOM_MARK.value=post?0:1; /* a shop room's surfaces mark themselves for the last pass only when there is one (copenhagen/shops.js) */if(overviewOn)overviewUnder(true);if(post)post.render(scene,camera);else renderer.render(scene,camera);if(overviewOn)overviewUnder(false);fpsMeter?.end();} /* ?fixed: __cineFrame(n,false) steps the world without drawing (scripts/cine-check) */
 const cpu2=performance.now();lastCpuMs=cpu2-cpu0;cpuShown+=(lastCpuMs-cpuShown)*.05;
 if(perfOverlay)perfOverlay.split(cpu1-cpu0,cpu2-cpu1); // game code vs. render submission: CPU- or GPU-bound
}
function resizeCamera(){camera.aspect=captureFrame.w/captureFrame.h;camera.updateProjectionMatrix();}
requestAnimationFrame(frame);

async function boot(){
 try{
   try{registerCities((await json('/cities/index.json')).cities);}catch{} // community-built cities
   if(import.meta.env.PROD&&CITIES.copenhagen)delete CITIES.helsinki; // the site ships Copenhagen only: Helsinki's and Tampere's data stay in the repo for the tests (vite.config.js siteOnly)
   city=useCity(selectCity(location.search));track('pageview',{city:city.id,era:city.era===1760?'1760':'today',device:touchScreen?'phone':'desktop'});if(city.scenery!=='helsinki')for(const m of [ground.material,surfaceMaterial]){m.defines={...m.defines,NO_PORT_YARD:''};m.needsUpdate=true;}if(city.id==='copenhagen'){surfaceMaterial.defines={...surfaceMaterial.defines,ASPHALT_CYCLE_TRACKS:''};surfaceMaterial.needsUpdate=true;}if(city.era===1760){playerCars.headlights=false; /* the coach: no electric beams */surfaceMaterial.defines={...surfaceMaterial.defines,DIRT_ROADS:''};surfaceMaterial.needsUpdate=true;ground.material.defines={...ground.material.defines,DIRT_GROUND:''};ground.material.needsUpdate=true;}for(const id of city.era===1760?HIDE_1760:city.id==='copenhagen'?HIDE_TODAY:[])placeHidden.add(id); /* today: the Opera's block (hand-built in landmarks.js) */if(city.id==='copenhagen'){ground.material.defines={...ground.material.defines,URBAN_GROUND:''};ground.material.needsUpdate=true;} /* unmapped ground in the city is paving, not grass: parks and lawns are mapped */ // Helsinki's lower port yard cut-out
   if(city.id==='copenhagen'){STARTER_VISUALS.bike={kind:'ladcykel',color:'#26302b'};if(new URLSearchParams(location.search).get('car')!=='classic'){playerCars.upgradeBody('/models/player-car.glb').catch(e=>console.warn('Player car body:',e.message));vehicleBodies=loadVehicleBodies().catch(e=>{console.warn('Vehicle bodies:',e.message);return 0;});loadColouredModel('/models/bikes/ladcykel-box.glb').then(setLadcykelBox);}}if(blenderModels()){ // Blender models: all requests start now, in parallel with the city data, and are awaited where used
    const today=city.era!==1760;
    blenderLoads={boats:loadColouredModels('/models/boats/',today?['sail','motor','wooden','tour','havnebus']:['ship','schooner','amphion','frigate','galleon']),
     rackBike:today?loadColouredParts('/models/bikes/rack-bike.glb'):Promise.resolve(null),
     furniture:loadColouredModels('/models/furniture/',today?['lamp','mast-lamp','park-lamp','bench','bin','traffic-light','crossing-light','wire-shade','bollard','shelter','hotdog-stand','cargo-bike']:['lantern']),
     scooter:today?loadColouredParts('/models/bikes/scooter.glb').then(parts=>{if(parts){setScooterModel(bakeColoured(parts,{},{paint:'paint'}));parts.forEach(p=>p.geometry.dispose());}}):Promise.resolve(),
     buses:today?Promise.all(['city','trunk'].map(async k=>{const parts=await loadColouredParts(`/models/buses/${k}.glb`);if(parts){const by=new Map();for(const p of parts){if(!by.has(p.name))by.set(p.name,[]);by.get(p.name).push(p.geometry);}setBusBodies({[k]:new Map(Array.from(by,([n,gs])=>[n,gs.length>1?mergeGeometries(gs):gs[0]]))});}})):Promise.resolve(),
     trees:/[?&]eztrees\b/.test(location.search)?Promise.resolve(null):loadTreeModels(), // Daniel's tree models: the near crowns of the broadleaf trees (ez-trees.js); ?eztrees keeps the procedural ones
     can:today?loadColouredModel('/models/props/can.glb'):Promise.resolve(null), // pant (game.js, pant.js)
     pumpkins:(()=>{let p=null;return ()=>p??=today?loadPumpkins('/models/props/pumpkins.glb'):Promise.resolve(null);})(), // Halloween (seasons.js): fetched when that season is on, not the rest of the year
     dog:loadDogModel('/models/animals/dog.glb').then(setDogModel), // the walkers' dogs (person-model.js)
     statues:()=>today?Promise.all([loadColouredModel('/models/statues/frederik-v.glb').catch(()=>null),loadColouredModel('/models/statues/hc-andersen.glb').catch(()=>null)]).then(([frederikV,hca])=>({frederikV,hca})):Promise.resolve({}), /* fetched once the game is ready (0.9 MB that held the start back): set up when they arrive, landmarks.addStatues */ // CC BY: Frederik V at Amalienborg (alexabhisak's untextured upload, coloured by zone in scripts/models/frederik_v.py; unveiled 1771), H.C. Andersen by City Hall (rigsters; 1961): today only
     casts:()=>today&&city.id==='copenhagen'?Promise.all([loadPeopleModels('/models/people/',['M_King','W_Casual']),loadArmouredHorse('/models/carriage/armored-horse.glb.gz')]).then(([lib,horse])=>({king:lib?.models.find(m=>m.name==='M_King'),woman:lib?.models.find(m=>m.name==='W_Casual'),horse})):Promise.resolve(null), /* fetched once the game is ready, as the scans are: the figures the statues are cast from (statue-cast.js; Absalon, the fishwife) */
     carriage:today?Promise.resolve():Promise.all([loadColouredModel('/models/carriage/coach.glb'),loadColouredParts('/models/carriage/horse.glb'),loadArmouredHorse('/models/carriage/armored-horse.glb.gz'),loadBrougham('/models/carriage/brougham.glb.gz','/models/carriage/brougham.jpg'),loadCoachman('/models/carriage/coachman.glb.gz')]).then(([coach,horse,armoured,brougham,coachman])=>setCarriageModels({coach,horse,armoured,brougham,coachman,bake:bakeColoured}))};}if(city.era===1760){STARTER_VISUALS.none=['bike','scooter'];PERSON_PERIOD.year=1760;document.body.classList.add('era-1760');{const t=document.querySelector('.boot-tagline');if(t?.firstChild?.nodeType===3)t.firstChild.textContent='Ride a coach through Copenhagen in 1760.';const k=t?.querySelector('.boot-era-key'),h=t?.querySelector('.boot-era-touch');if(k)k.textContent='Press Y to come back to today.';if(h)h.textContent='Open the menu to come back to today.';}
    // the errand boy dresses for the century too: red wool coat, breeches, stockings and a black hat
    Object.assign(travelRenderer.look,personLook(2026,{height:1.75,skirt:false,age:'adult',shirt:'#8a2a22',trousers:'#3b2f25',coat:.8,outer:'coat',hat:'#1d1b19',hairStyle:'cap',tights:'#e6e0d0',shoes:'#1b1714',bagType:'shoulder',bagColor:'#6b4a32',accessory:null,phoneWalk:false,scarf:null,stoop:0}));}updateWorldhoodBrand(city);setPlayableRadius(city.radius||2000);
   const helsinki=city.scenery==='helsinki';
   if(!helsinki)finale.zone=null; // station tram scheduling belongs to Helsinki; pursuit rules are shared
   if(!helsinki&&city.projection?.startsWith('+proj'))useProjection(city.projection,city.origin);
   if(city.liveries?.tram)setTramLivery(city.liveries.tram);if(city.liveries?.bus)setBusLivery(city.liveries.bus);
   progress(8,`Loading ${city.name}`);
   const d=unpack(dataUrl('city.pack')).then(bytes=>expandCity(JSON.parse(new TextDecoder().decode(bytes))));
   const terrainData=city.terrain?.file?unpack(dataUrl(city.terrain.file)).then(decodeTerrain).catch(e=>{console.warn('Terrain unavailable; the city stays flat:',e);return null;}):null; // ground elevation (src/terrain.js)
   const anchorData=city.id.startsWith('copenhagen')?json(dataUrl('anchors.json')).catch(()=>null):null,eraData=city.era===1760?json(dataUrl('era.json')).catch(()=>null):null;
   const boatData=city.id.startsWith('copenhagen')?json(dataUrl('boats.json')).catch(()=>null):null;
   const stallData=city.era===1760?json(dataUrl('stalls.json')).catch(()=>null):null;
   const cafeData=city.id==='copenhagen'?json(dataUrl('cafes.json')).catch(()=>null):null;
   const railData=city.id==='copenhagen'?json(dataUrl('rails.json')).catch(()=>null):null;railsLoading=railData; /* createTrees waits for it: no generated tree on a track */
   const cycleMarkData=city.id==='copenhagen'?json(dataUrl('cycle-marks.json')).catch(()=>null):null; // bicycles painted on the cycle tracks (scripts/surface-dissolve.mjs)
   const roadMarkingData=city.id==='copenhagen'?json(dataUrl('road-markings.json')).catch(()=>null):null; // where the city's road-marking register is painted in the surface chunks (scripts/kk-markings.py)
   const radioData=city.id==='copenhagen'?json(dataUrl('radio-stations.json')).catch(()=>null):null; // car radio playlists (public domain / CC recordings, streamed)
   const streetSurveyData=city.id==='copenhagen'?json(dataUrl('street-survey.json')).catch(()=>null):null; /* streets set right from the orthophoto: kerb points not laid, rows laid instead, bicycles painted on a track (scripts/street-survey.mjs) */
   const kerbLevelData=city.id==='copenhagen'?json(dataUrl('kerb-level.json')).catch(()=>null):null; /* kerb rows cut to where the ground changes across them: no stubs in the asphalt, no kerb across a cycle track's end (scripts/kerb-level.mjs) */
   const kerbEdgeData=city.id==='copenhagen'?json(dataUrl('kerb-edges.json')).catch(()=>null):null; /* the kerbs read off the ground: a row along every edge where the drawn ground changes level (scripts/kerb-edges.mjs); with it the pack's surveyed rows are not laid */
   const kerbJoinData=city.id==='copenhagen'?json(dataUrl('kerb-joins.json')).catch(()=>null):null; // the kerb rows' stubs to drop and the pieces to lay between their ends (scripts/kerb-join.mjs)
   const parkedData=city.id==='copenhagen'?json(dataUrl('parked.json')).catch(()=>null):null; // kerbside parked cars (scripts/parked-cars.py)
   if(parkedData)parkedData.then(pd=>{if(pd?.cars&&!pd.forecourt){pd.forecourt=true;pd.cars.push(...forecourtCars());}}); // the car park in the middle of the Central Station's loop: no register has it (the forecourt is the railway's ground)
   const pedestrianLaneData=city.id==='copenhagen'?json(dataUrl('pedestrian-streets.json')).catch(()=>null):null; // car lanes that lie in a pedestrian street (scripts/pedestrian-streets.mjs): traffic keeps off them, the player drives where he likes
   const shutLaneData=city.id==='copenhagen'&&!/[?&]noshut\b/.test(location.search)?json(dataUrl('shut-lanes.json')).catch(()=>null):null; // lanes the robot driver could not get a car through (robot-driver.js): traffic keeps off them. ?noshut: without the list, for the robot's own run that writes it
   const quayShoreData=city.id==='copenhagen'?json(dataUrl('quay-shores.json')).catch(()=>null):null; // banks that are quays by what is drawn behind them (scripts/quay-shores.mjs; quay.js hardShores)
   const laneGroundData=city.id==='copenhagen'?json(dataUrl('lane-ground.json')).catch(()=>null):null; // what the streets get back after the ground is shaped (scripts/lane-ground.mjs; terrain.js smoothLaneGround)
   const roadWallData=city.id.startsWith('copenhagen')?json(dataUrl('road-walls.json')).catch(()=>null):null; // the model's walls standing on the roads (scripts/road-walls.mjs; 1760: gateways and house ends drawn shut across the carriageway)
   const furnitureData=city.furniture?json(dataUrl(city.furniture)).catch(()=>null):null; // street furniture detected in street-level photos (optional, any city)
   let mobilityData,landcoverData,tramData;[data,roofIndex,surfaceIndex,mobilityData,landcoverData,tramData,extensions]=await Promise.all([d,json(dataUrl('buildings3d-index.json')),json(dataUrl('surface-index.json')),json(dataUrl('mobility.json')).then(expandMobility),json(dataUrl('landcover.json')),json(dataUrl('trams.json')),loadExtensionIndex(json)]);
   if(eraData){const late=dropLateBridges(data,mobilityData?.walks,(await eraData)?.lateBridges,mobilityData?.roads);if(late.length)console.info('Bridges built after the era left out (era.json lateBridges)',late.length);} /* today's footbridges in 1760: Inderhavnsbroen, the 2016 bridge by the Bryghus, Kastellet's side bridges */
   if(city.era===1760)cutFootprints1760(data.buildings);else if(city.id==='copenhagen')operaFootprint(data.buildings); /* the Opera's mapped outline is its roof: the body under it is what is solid */ // today's Christiansborg main block is cut out of 1760 (the first palace is drawn instead: landmarks.js CUT_1760); the riding ground's wings keep their outline
   if(city.id.startsWith('copenhagen'))tramData={...tramData,paths:[],stops:[]}; // no street trams: its trams.json holds S-train route relations (Boulevard tunnel); drawn as tram track they crossed Nørreport at street level
   await prepareParts(city,roofIndex,data,eraData,placeHidden,SKYWAY_CLEAR,json); // src/main-parts.js
   if(city.facades)attachFacades(roofIndex,await json(dataUrl(city.facades)).catch(()=>null)); // photo-described street fronts (optional, any city)
   if(city.estimatedFacades)estimateFacades(roofIndex,{era:city.era}); // plausible fronts for untextured official meshes (see facade-data.js)
   // Photo-matched places (squares with their tram stop, trees and landmarks; scripts/place-build.mjs): measured heights,
   // register trees with species heights, and the buildings their landmarks replace.
   places=(await Promise.all((city.places||[]).map(p=>json(dataUrl(`places/${p}.json`)).catch(()=>null)))).filter(Boolean);
   if(city.id==='copenhagen'){for(const id of MARKET_HALLS)placeHidden.add('kk-'+id);hideMarketHuts(data.buildings);hallTrees(data.trees,data.buildings);}if(city.id==='copenhagen'){for(const id of hideSquareHouses(data.buildings))placeHidden.add(id);} /* the metro's roof lights and lift houses on Rådhuspladsen are built by the square (copenhagen/raadhuspladsen.js) */if(city.id==='copenhagen'){for(const id of hidePladsHouses(data.buildings))placeHidden.add(id);takePladsCreek(data);} /* Israels Plads' four stair houses and the ramp's block under its west fold are drawn (or not) by copenhagen/israels-plads.js, and its creek is no water to swim in */ // Torvehallerne's two halls and four kiosks are drawn by copenhagen/market-halls.js, not as the model's plain blocks and brick boxes; its trees are pollarded planes
   if(city.id==='copenhagen'){for(const id of hideBusRoof(data.buildings))placeHidden.add(id);} // the bus stops' roof on Bernstorffsgade was drawn as a block of brick across the street: left out, a roof on posts stands there (copenhagen/banegaardspladsen.js)
   if(city.id==='copenhagen'){for(const id of hideColonnade(data.buildings))placeHidden.add(id);} // Amalienborg's colonnade was drawn as a yellow house with a shop, solid across Amaliegade: left out, eight columns and a beam stand there (copenhagen/amalienborg.js)
   for(const pl of places){const inPlace=t=>hypot(t.p[0]-pl.centre[0],t.p[1]-pl.centre[1])<pl.radius;
    data.trees=[...data.trees.filter(t=>!inPlace(t)),...pl.trees.filter(inPlace)];for(const id of pl.hideBuildings||[])placeHidden.add(id);
    for(const t of roofIndex.tiles)for(const part of t.parts)if(pl.heights?.[part.id]&&!part.facade?.height)part.measuredHeight=pl.heights[part.id];}
   // The catalog lists every destination; only the requested region blocks startup.
   if(helsinki)data.landmarks.push({...HARBOUR_START});
   for(const e of extensions)data.landmarks.push(...(e.starts||[]));
   setSettSquares(city.id==='copenhagen'?[...SETT_SQUARES,...NYHAVN_SQUARES,...strogetSquares(data.pavement)]:null);if(city.id==='copenhagen')data.trees=noKrinsenTrees(data.trees,data.parks); /* Kongens Nytorv: the square in setts, no made-up trees on Krinsen's lawn (copenhagen/kongens-nytorv.js); Nyhavn's two quays in cobbles (copenhagen/nyhavn.js); Strøget's floor in granite slabs across the street (copenhagen/stroget.js) */
   if(city.id==='copenhagen')addSettSquares(FORECOURT_SQUARES); // the Central Station's forecourt in setts (copenhagen/banegaardspladsen.js, docs/places/hovedbanegaarden.md round 86)
   if(city.id==='copenhagen')addSettSquares(slotspladsSquares(data.pavement)); // Christiansborg Slotsplads in setts (copenhagen/christiansborg.js, docs/places/christiansborg.md)
   if(city.id==='copenhagen')addSettSquares(AMALIENBORG_SQUARES); // Amalienborg's square in cobbles between the register's sett bands (copenhagen/amalienborg.js, docs/places/amalienborg.md)
   if(city.id==='copenhagen')data.landmarks.push(...STATION_STARTS.map(l=>({...l})));if(city.id==='copenhagen')data.landmarks.push(...STREET_STARTS.map(l=>({...l}))); // Nørreport and the Central Station: on the map and in the list of starts (copenhagen/landmarks.js)
   areaLabel=areaCaption(helsinki?[...HELSINKI_AREAS,...extensions.flatMap(e=>e.starts||[])]:data.landmarks,city.name);
   if(city.era===1760)renameStarts(data.landmarks,{'Little Mermaid':'Langelinie','Højbro Plads':'Højbro','Bispetorvet':'Bispegården','Frue Plads':'Vor Frue Kirkegård'}); // names of 1760 (?start= keys unchanged): the statue is from 1913, Højbro Plads from after the 1795 fire, Bispetorvet and Frue Plads from after 1807 (the bishop's house and Vor Frue's churchyard then)
   let eraArrival=null;try{eraArrival=JSON.parse(sessionStorage.getItem('era-jump')||'null');sessionStorage.removeItem('era-jump');}catch{} // Y in Copenhagen: same spot, other century (a spot without finite x and z, e.g. a NaN position stored as null, starts at the usual place: it threw in the HUD's location readout and the boot failed)
   const requestedStart=new URLSearchParams(location.search).get('start'),firstStart=(eraArrival?.to===city.id&&Number.isFinite(eraArrival.x)&&Number.isFinite(eraArrival.z)?{name:nearestPlaceName(data.landmarks,eraArrival)||'Copenhagen',district:city.name,x:eraArrival.x,z:eraArrival.z,heading:Number.isFinite(eraArrival.heading)?eraArrival.heading:0}:null)||(n=>n?data.landmarks.find(l=>l.name===n):null)(raceStartName(new URLSearchParams(location.search).get('race'),city.era===1760)) /* ?race=<id> (a shared result): at that race's start; nothing starts by itself (game.js arms a race once you have driven 30 m off) */||pickStart(data.landmarks,requestedStart)||pickStart(data.landmarks,city.defaultStart)||(helsinki?HARBOUR_START:data.landmarks[0]);
   treeTrunks=createTreeTrunks({lanes:mobilityData.roads.edges});
   treeTrunks.setRoom(); // a trunk beside a lane leaves a passing car half a metre (tree-trunks.js TRUNK_ROOM)
   const regionStages=new Map(),transitQueue=[],addTransit=e=>{if(!tramSim||!buses)transitQueue.push(e);else installTransit(e.transitLines,{trams:tramSim,tramRenderer,buses:buses.simulation});};
   extensionStreamer=createExtensionStreamer({entries:extensions,load:e=>loadExtension(e,json,unpack),onError:handleTileError,install:async e=>{
    if(gameIsStopped())return;
    if(!world){applyExtensions([e],{data,roofIndex,surfaceIndex,mobility:mobilityData});addTransit(e);return;}
    // Finish nearby ground before opening the region. Other tiles continue to stream ahead.
    surfaceStreamer.add(e.surfaces);await surfaceStreamer.ensure(car,{radius:1000,aheadSeconds:12});
    if(gameIsStopped())return;
    let stage=regionStages.get(e.id);
    if(!stage){
     const roadStart=mobility.roads.edges.length,walkStart=mobility.walks.edges.length;addTransit(e);
     applyExtensions([e],{data,roofIndex,surfaceIndex,mobility,world,police,activate:false});
     stage={roads:mobility.roads.edges.slice(roadStart),walks:mobility.walks.edges.slice(walkStart)};regionStages.set(e.id,stage);
    }
    if(!stage.trees){treeTrunks.addLanes(stage.roads);await createTrees(e.city.trees);stage.trees=true;}
    if(!stage.buildings){createFallbackBuildings(e.city.buildings);stage.buildings=true;}
    if(!stage.streets){streetLife.append({roads:stage.roads,walks:stage.walks,pavement:e.city.pavement});world.objects.add(breakableSigns.bodies);npcScooters?.refreshRoutes(mobility.walks,world);stage.streets=true;}
    if(!stage.water){rebuildSea(Math.max(...e.mapBounds.map(Math.abs)));stage.water=true;}
    if(!stage.active){activateExtension(e);stage.active=true;}
    drawMapBase();updateDataCounts();
   }});
   await extensionStreamer.ensureStart(firstStart);
   mapView=mapViewFor(extensions);
   // ~0.375 px per metre, as before, whatever the map frame size.
   mapCache.width=mapCache.height=Math.min(4096,Math.round(mapView.size*.375));
   // Hilly cities: everything below samples the shared height field; the flat ground plane gives way to a terrain mesh.
   await breathe();
   if(setTerrain(await terrainData)){{const n=city.id==='copenhagen'?rowGrounds(roofIndex.tiles,data.buildings,groundAt):0;if(n)console.info('Rows with their floors counted from the eaves, the street\'s level given to their fronts',n);} /* main-parts.js: Nyboder */const fileGround=groundChecksum(); /* the height file as it arrived, before the steps below: lane-ground.json names the file it was made for */if(city.id==='copenhagen')console.info('Water bodies levelled',flattenWaterBodies());if(city.id.startsWith('copenhagen')){const pools=extractPerchedPools(data);if(pools.length)cityModel.add(createPoolSheets(pools));console.info('Perched pools (fountains, ponds above their water level)',pools.length);}if(city.id.startsWith('copenhagen'))buildWaterMask(data.water,terrain()?.extent);await breathe(); /* the terrain's steps are a second each on a phone: the page gets a turn between them (a phone turned on its side while loading waited for the whole block before the picture filled the screen) */if(city.era===1760)console.info('Water at street height sunk below its banks (the moat)',sinkShallowWater((x,z)=>inWaterPolygons(data.water,x,z)));{const t0=performance.now(),n=raiseDryHollows((x,z)=>inWaterPolygons(data.water,x,z));console.info('Dry hollows raised to quay height',n,Math.round(performance.now()-t0)+' ms');}await breathe();if(city.id.startsWith('copenhagen')){const t0=performance.now(),n=levelBanks((x,z)=>inWaterPolygons(data.water,x,z));console.info('Banks levelled to the quay',n,Math.round(performance.now()-t0)+' ms');}{const fix=laneGroundData&&await laneGroundData;if(fix){const n=smoothLaneGround(fix,fileGround);console.info('Streets smoothed where the two steps above bent them (grid samples)',n,n?'':'left out: the list was made for another height file');}} /* the steps above move the ground sample by sample: a street through a raised bank climbed a step (182 kinks of 5 degrees along the lanes, 7 with this) */if(city.id==='copenhagen'){const sj=await json(dataUrl('stations.json')).catch(()=>null);if(sj?.beds?.length)console.info('Bicycle beds sunk into the ground (grid samples)',sinkBeds(sj.beds,{depth:sj.bedDepth,slope:sj.bedSlope}));}if(city.id==='copenhagen'){let n=0;for(const F of pladsFolds())n+=levelGround([F.outline],groundAt(F.datum[0],F.datum[1]),PLADS.level);console.info('Israels Plads: the ground under and round its two folds levelled (grid samples)',n);}if(city.id==='copenhagen'){const r=sinkParkLake(data,{waterAt,sink:sinkLakeBed});console.info('Ørstedsparken: the lake\'s bed sunk under its water out to the mapped shore (grid samples)',r.moved);} /* the elevation model's long banks and the ridge it has for the footbridge (copenhagen/orstedsparken.js) */ /* the elevation model's smooth mounds where the folds are built (copenhagen/israels-plads.js) */if(city.id==='copenhagen'){const dry=findDryDecks(data,{ground:groundAt,wet:(x,z)=>inWaterPolygons(data.water,x,z)});if(dry.length)console.info('Bridges over dry ground: the ridge cut out of the ground under them (grid samples)',cutDeckRidges(dry,{reach:DRY_DECK.REACH,abut:DRY_DECK.ABUT}),dry.map(d=>d.name).join(', '),'| houses under them drawn as low sheds',shedsUnderDecks(dryDecks()).join(', '));} /* Langeliniebroen: the elevation model has the bridge as a bank across the rail yard; before the houses, trees and tracks take their heights */ /* Nørreport's beds lie about 40 cm under the plaza ("in reality that is curved in the ground, not flat") */await breathe();if(city.era===1760){const t0=performance.now(),n=raiseRamparts(data.buildings.filter(b=>!(isRampart(b)&&(placeHidden.has(b.id)||placeHidden.has('kk-'+b.id)))) /* a hidden gate sliver (era.json) raises no ground */,{houses:data.buildings.filter(b=>(b.bbox??=bounds(b.rings),!isRampart(b)&&!undrawnFootprint(b)))}),walls=new SpatialIndex(data.buildings.filter(isRampart));data.water.dry=(x,z)=>!!walls.at(x,z)&&groundAt(x,z)>(waterAt(x,z)??-Infinity)+.3;console.info('Ramparts raised into the ground',n,Math.round(performance.now()-t0)+' ms');} /* bastions standing in today's lakes are dry land (geo.js inWaterPolygons) */ /* paths along the lakes and quays lie level, not down the blurred bank */surfaceMaterial.defines={...surfaceMaterial.defines,TERRAIN:''};surfaceMaterial.needsUpdate=true;ground.visible=false;cityModel.add(createTerrainGround(ground.material,city.id.startsWith('copenhagen')?{cell:touchScreen?20:10,chunk:touchScreen?30:180 /* phones: 600 m chunks (1.8 km before: five of them in view were 81,000 triangles of ground, nearly all of it past the fog) */,wet:(soft=>(x,z)=>inWaterPolygons(data.water,x,z)&&!soft?.(x,z))(city.id==='copenhagen'?softShore(data):null) /* a lake with banks of earth is no quay: the ground beside it goes down with the bank (copenhagen/orstedsparken.js) */,shallow:{margin:.08,deep:(data.parks||[]).filter(p=>/Nurmikko|Kenttä/.test(p.kind)&&p.rings?.[0]?.length>3)}} /* deep: the lawn polygons themselves, cell by cell */ /* shallow: the bare ground 8 cm (plus its triangles' sag) under the street, not 50 cm: a step and floating furniture beside every unmapped strip; the mapped lawns (sunk 22 cm below) keep it deep */ /* phones: a 20 m grid (flat city, mostly under streets): a quarter of ~270k triangles */:undefined));}
   if((landcoverData.polygons||landcoverData.runs||[]).length)cityModel.add(settleObject(createLandcover(landcoverData)));
   if(city.id.startsWith('copenhagen')){const lawns=(data.parks||[]).filter(p=>/Nurmikko|Kenttä/.test(p.kind)&&p.rings?.[0]?.length>3).map(p=>p.rings);if(lawns.length){const g=settleObject(createLandcover({polygons:lawns,chunk:450}),{maxEdge:touchScreen?40:10,tolerance:touchScreen?.3:.18}); /* phones: 40 m and 30 cm (1760: 503k triangles at 20 m/18 cm) */ /* phones: 20 m (1760's fields drew ~840k triangles at 10 m) */ /* lawns lie under the surfaces: a coarser drape (1760's fields and ramparts made ~5M triangles); 450 m chunks, so the ones behind the camera are culled (900-1800 m chunks drew 1.4M triangles of a 1760 frame) */g.name='Mapped lawns (under the surfaces)';g.position.y-=touchScreen?.3:.22;g.updateMatrixWorld(true);cityModel.add(g);/* the coarse drape strays up to 18 cm: sunk below it, lawns no longer poke through paved squares (1760 blotches); terrain ground sits 50 cm down */}} // lawns the surface data leaves bare (Krinsen on Kongens Nytorv, park lawns)
   await breathe();
   cphParkBridge=city.id==='copenhagen'&&hasTerrain()?parkBridge(data,groundAt):null;if(cphParkBridge)addRaisedDecks([cphParkBridge]); // before the sea: a raised deck gets no deck plate, no handrails and no ground raised under it (sea.js, quay.js)
   {const q=quayShoreData&&await quayShoreData;if(q?.half){const keys=new Set();for(let i=0;i+1<q.half.length;i+=2)keys.add(q.half[i]+','+q.half[i+1]);data.hardShores=keys;}}
   sea=createSea(data.water,data,{helsinkiHarbour:helsinki,deckColor:city.era===1760?'#6b5e4e':'#4a4b4d',deckTexture:city.era===1760?'setts':'asphalt',skipBollards:city.id==='copenhagen'?(x,z)=>onQuaySteps(x,z,.8):null /* the quay's own mooring posts stood up through Gammel Strand's wall */});tintSea(sea);await breathe();if(hasTerrain()){console.info('Ground raised under bridge decks the elevation model never saw',raiseBridgeDecks(sea.group.userData.bridges,(x,z)=>inWaterPolygons(data.water,x,z)));console.info('Bridge deck plates brought down under the paving',settleBridgeDecks(sea.group));}setSurfaceBridges(sea.group.userData.bridges);cityModel.add(sea.group);ground.geometry.dispose();ground.geometry=sea.groundGeometry;await breathe();
   pavements1760(city,data,touchScreen,ground,cityModel); // src/main-ground.js
   // Helsinki's hand-built scenery (landmarks, harbour, street life, signs). Other cities get the generic engine only.
   async function buildHelsinkiScenery(){
   const {createKauppatori,createHarbour,createBindAds,createLasipalatsiStops,createKauppatoriTramStops,createStationStreetLife,createStationStatues,createStationBuildingDetails,createWaterfrontLandmarks,createStreetNameSigns,createPalaceLife,createRouteDirectionSigns,createCityHallFlag,createLaivasillankatuSigns,createKauppatoriFingerpost,createSofiankatuSigns,createRouteCrossingSigns,createEtelarantaGantry,createSenateStreetProps,createUniversityLife,createKauppatoriRoadworks,createMannerheimintieGantry,createKaivokatuDetails,createKamppiChapel,createTerminalLife,helsinkiPage}=await import('./helsinki-scenery.js');helsinkiPage(); // Helsinki's own scenery modules load with Helsinki only
   progress(30,'Loading roads and waterfront');
   const [pavilions]=await Promise.all([new GLTFLoader().loadAsync('/models/senate-pavilions.glb'),loadSenateMaterials(Math.min(8,renderer.capabilities.getMaxAnisotropy()))]);
   pavilions.scene.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});cityModel.add(pavilions.scene);
   const senate=createSenateSquare(data.pavement);cityModel.add(senate.group);
   const market=createKauppatori(data);marketScene=market;cityModel.add(market.group);
   cityModel.add(createMarketStreetSurface(data));
   const crossingSigns=createSofiankatuSigns(data);cityModel.add(crossingSigns);
   const routeCrossingSigns=createRouteCrossingSigns(data,mobilityData.walks.edges);cityModel.add(routeCrossingSigns);
   const roadworks=createKauppatoriRoadworks(data,correctHarbourLanes(mobilityData),{existingCrossingPosts:[...crossingSigns.userData.placed,...routeCrossingSigns.userData.placed]});cityModel.add(roadworks.group);
   const senateProps=createSenateStreetProps(data);cityModel.add(senateProps.group);
   const kaivokatuDetails=createKaivokatuDetails(data);cityModel.add(kaivokatuDetails.group);
   marketLife=createMarketLife(data,market.stalls,{obstacles:roadworks.placementObstacles});knockables=roadworks.knockables;cityModel.add(marketLife.group);
   birdColonies=marketGullColony(data,market.stalls,{shore:shoreSamples(data.water,{radius:data.radius,extent:data.extent}),inWater:(x,z)=>inWater(data.water,x,z)}); // Kauppatori's gulls
   universityLife=createUniversityLife(data);cityModel.add(universityLife.group);detailPeople=[...marketLife.people,...universityLife.people];
   harbour=createHarbour(data);cityModel.add(harbour.group);
   const harbourSigns=createLaivasillankatuSigns();cityModel.add(harbourSigns);harbour.group.userData.laivasillankatuSigns=harbourSigns.userData;
   const marketFingerpost=createKauppatoriFingerpost();cityModel.add(marketFingerpost);harbour.group.userData.kauppatoriFingerpost=marketFingerpost.userData;
   const destinationSigns=createRouteDirectionSigns();cityModel.add(destinationSigns);harbour.group.userData.destinationSigns=destinationSigns.userData;
   const etelarantaGantry=createEtelarantaGantry();cityModel.add(etelarantaGantry);harbour.group.userData.etelarantaGantry=etelarantaGantry.userData;
   const mannerheimintieGantry=createMannerheimintieGantry();cityModel.add(mannerheimintieGantry);harbour.group.userData.mannerheimintieGantry=mannerheimintieGantry.userData;
   waterfrontLandmarks=createWaterfrontLandmarks();waterfrontLandmarks.update(0);cityModel.add(waterfrontLandmarks.group);
   const streetNames=createStreetNameSigns(data);cityModel.add(streetNames);harbour.group.userData.streetNames=streetNames.userData;harbour.group.userData.waterfront=waterfrontLandmarks.group.userData;
   palaceLife=createPalaceLife();cityModel.add(palaceLife.group);harbour.group.userData.palaceLife=palaceLife.group.userData;
   cityHallFlag=createCityHallFlag();cityModel.add(cityHallFlag.group);harbour.group.userData.cityHallFlag=cityHallFlag.group.userData;
   const statues=createStationStatues();cityModel.add(statues.group,createStationBuildingDetails(),createStationKiosk(data.buildings.find(b=>String(b.ratu)===String(STATION_KIOSK_RATU))));
   const uspenski=createUspenskiCathedral();cityModel.add(uspenski.group);
   const streetObstacles=[...senate.obstacles,...market.obstacles,...harbour.obstacles,...statues.obstacles,...roadworks.obstacles,...senateProps.obstacles,...kaivokatuDetails.obstacles,...uspenski.obstacles];
   const kamppiChapel=createKamppiChapel();cityModel.add(kamppiChapel.group);streetObstacles.push(...kamppiChapel.obstacles);
   streetObstacles.push(...(harbourSigns.obstacles||[]),...(etelarantaGantry.obstacles||[]),...(mannerheimintieGantry.obstacles||[]));
   const lasipalatsiStop=createLasipalatsiStops(data,streetObstacles);cityModel.add(lasipalatsiStop.group);streetObstacles.push(...lasipalatsiStop.obstacles);harbour.group.userData.lasipalatsiStop=lasipalatsiStop.group.userData;
   const kauppatoriStops=createKauppatoriTramStops(data,streetObstacles);cityModel.add(kauppatoriStops.group);streetObstacles.push(...kauppatoriStops.obstacles);harbour.group.userData.kauppatoriStops=kauppatoriStops.group.userData;
   stationStreetLife=createStationStreetLife(data,tramData,streetObstacles);cityModel.add(stationStreetLife.group);streetObstacles.push(...stationStreetLife.obstacles);detailPeople.push(...stationStreetLife.people);
   const ads=await createBindAds(data,tramData.stops,streetObstacles);cityModel.add(ads.group);
   terminalLife=createTerminalLife(data,mobilityData.walks,[...streetObstacles,...ads.obstacles]);cityModel.add(terminalLife.group);detailPeople.push(...terminalLife.people);
   harbour.group.userData.bindAds=ads.group.userData;harbour.group.userData.stationStatues=statues.group.userData;
   // Route street furniture: parked cars and bike racks are solid obstacles; bins and e-scooters are knockable.
   const furniture=createStreetFurniture(data,correctHarbourLanes(mobilityData),tramData,{obstacles:[...streetObstacles,...ads.obstacles]});cityModel.add(furniture.group);streetObstacles.push(...furniture.obstacles);knockables=combineKnockables([knockables,furniture.knockables,senateProps.knockables,marketLife.knockables,universityLife.knockables,harbour.knockables]); // + loose parked bikes/scooters (Senate, Kauppatori, Yliopistonkatu, terminal docks)
   // Parked e-scooter clusters and HSL city-bike stations: knockable bikes/scooters, solid dock rows (parked-micromobility.js).
   const micromobility=createParkedMicromobility(data,correctHarbourLanes(mobilityData),tramData,{obstacles:[...streetObstacles,...ads.obstacles],avoid:[...furniture.plan.bins,...furniture.plan.scooters,...furniture.plan.racks]});cityModel.add(micromobility.group);streetObstacles.push(...micromobility.obstacles);knockables=combineKnockables([knockables,micromobility.knockables]);
   // Light sign posts bend/snap instead of stopping the car (breakable-signs.js): their footprints only guide placement.
   knockables=combineKnockables([knockables,breakableSigns]);
   return {streetObstacles,ads,crossingSigns,routeCrossingSigns,roadworks,senateProps,furniture,micromobility,market,kaivokatuDetails};
   }
   function genericScenery(){
    const empty=()=>({group:new THREE.Group(),userData:{},obstacles:[]});
    const life=()=>({group:new THREE.Group(),people:[],update(){},reset(){},snapshot:()=>({})});
    marketLife=life();universityLife=life();terminalLife=life();detailPeople=[];
    // Copenhagen's game layer (src/copenhagen): jobs, GPS line, sagas and the characters who give them.
    // The characters are spread across the city, so the crowd's single-centre culling is overridden.
    if(city.era===1760&&!carriage){const starter=carGroup.children[0];if(starter){starter.traverse(m=>{if(m.isMesh)m.visible=false;});carriage=createCarriage();carriage.position.z=1.2;starter.add(carriage);}} // 1760: the player's car becomes a coach and horses
    if(city.id.startsWith('copenhagen')){cph?.dispose?.();cph=createCopenhagenGame({scene,city,mobilityData,cityData:data,toast,paint:hex=>playerCars.setPaint(hex),soundOn:()=>sound,audio:()=>audioContext,blocked:(x,z)=>!!(world?.collisionBuildings||world?.buildings)?.at(x,z),night:on=>{if(!look)return;if(on){sagaLookBefore=look.name;if(look.name!=='night')look.set('night');}else{if(sagaLookBefore&&look.name==='night')look.set(sagaLookBefore);sagaLookBefore=null;}}});const npcCentre={x:0,z:0},npc=createInstancedPeople(cph.people,{name:'Copenhagen characters',center:npcCentre,walkable:(x,z)=>!world?.buildings.at(x,z)&&!inWaterPolygons(world?.water,x,z),onEvent:(e,p)=>{if(p.script!=='hca')return;toast(e==='caught'?'H.C. Andersen: "Caught you! Now, Chapter One of The Snow Queen..."':'H.C. Andersen: "Fine! Run! I shall put you in a story. A sad one."');}});
     // Nissefar is the nisse model (the pig-tails gnome, scripts/models/nisse.py), standing where the character stands (the generic body is shrunk out of sight).
     const nisseFar={mesh:null,p:npc.people.find(p=>p.script==='nisse')};if(nisseFar.p)readyGate.then(()=>loadOneMesh('/models/nisse.glb.gz')).then(m=>{if(!m?.geometry||!m.geometry.attributes.color&&!m.map||!npc.group.parent)return;const g=m.geometry.scale(1.15,1.15,1.15);nisseFar.mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial(m.map?{map:m.map,roughness:.75}:{vertexColors:true,roughness:.85}));nisseFar.mesh.castShadow=true;nisseFar.mesh.name='Nissefar';cityModel.add(nisseFar.mesh);nisseFar.p.height=.05;});
     // H.C. Andersen is a rigged figure too: the red-coat costume in black with dark trousers, a white cravat and a top hat on
     // the cool-man (scripts/people/costume_build.py ... R_HCA hat=top hair=keep detail=2.5); the generic body shrinks away.
     const hcaRig={fig:null,p:npc.people.find(p=>p.script==='hca')};if(hcaRig.p&&!/[?&]procedural/.test(location.search))readyGate.then(()=>loadPeopleModels('/models/people/',['R_HCA'])).then(lib=>{const m=lib?.models?.[0];if(!m||!npc.group.parent)return;hcaRig.fig=createRiggedFigure(m,{height:hcaRig.p.height||1.85,stand:true});defineFigure(hcaRig.fig.root);hcaRig.fig.root.traverse(o=>{if(o.isMesh)o.castShadow=true;});const root=hcaRig.fig.root,add=()=>{cityModel.add(root);hcaRig.p.height=.05;};compileSafe(root,camera,lightScene()).then(add,add);}); /* compiled before he joins the scene: he arrives after the start, and his shader was linked in the frame that first drew him */
     npc.update=(u=>(dt,player)=>{if(player){npcCentre.x=player.x;npcCentre.z=player.z;}u(dt,player);npc.group.visible=true;if(nisseFar.mesh){const q=nisseFar.p;nisseFar.mesh.position.set(q.x,groundAt(q.x,q.z),q.z);nisseFar.mesh.rotation.y=q.heading||0;}if(hcaRig.fig){const near=!player||Math.abs(player.x-hcaRig.p.x)<160&&Math.abs(player.z-hcaRig.p.z)<160;hcaRig.fig.root.visible=near;if(near&&(hcaRig.dt=(hcaRig.dt||0)+dt)>=.05){hcaRig.fig.update(hcaRig.dt,hcaRig.p);hcaRig.dt=0;}}})(npc.update); /* the rigged figure only near it (it was posed and drawn, 23,000 skinned triangles, every frame city-wide), and posed 20 times a second: he stands still, and each posing walks his skeleton some thirty times */cityModel.add(npc.group);marketLife={...life(),...npc,group:npc.group};detailPeople=npc.people;}
    harbour={group:new THREE.Group(),obstacles:[],knockables:null};knockables=combineKnockables([breakableSigns]); // traffic-signal posts bend when hit, in every city
    finale.zone=null; // station tram scheduling is Helsinki-specific
    const streetObstacles=[];for(const pl of places){const p=createPlace(pl,{textureUrl:dataUrl});cityModel.add(settleObject(p.group));streetObstacles.push(...p.obstacles);}
    return {streetObstacles,ads:empty(),crossingSigns:empty(),routeCrossingSigns:empty(),roadworks:empty(),senateProps:empty(),furniture:empty(),
     micromobility:{...empty(),knockables:{snapshot:()=>({})}},market:empty(),kaivokatuDetails:empty()};
   }
   progress(30,`Loading ${city.name} streets`);
   if(blenderLoads)await Promise.all([blenderLoads.scooter,blenderLoads.carriage,blenderLoads.buses]); // used by the scenery and the starter rides below
   await breathe();
   const {streetObstacles,ads,crossingSigns,routeCrossingSigns,roadworks,senateProps,furniture,micromobility,market,kaivokatuDetails}=helsinki?await buildHelsinkiScenery():genericScenery();
   staticCars=[...(furniture.enterableCars||[]),...(harbour.enterableCars||[]),...(stationStreetLife?.enterableCars||[])];
   // Detected street furniture: solid boxes join the obstacles; posts, bins and barriers can be knocked down.
   {const an=anchorData&&await anchorData;if(an){const ed=eraData&&await eraData;const later=!!blenderLoads&&city.era!==1760,lm=landmarks=createLandmarks({era:city.era,anchors:an,mills:ed?.mills||[],statuesLater:later});cityModel.add(landmarks.group);streetObstacles.push(...landmarks.obstacles);if(later){const load=blenderLoads.statues;readyGate.then(load).then(s=>{if(landmarks===lm)lm.addStatues(s);});}}}
   // HDMS Gorm (Danish armoured gunboat, 1870; model by martyn169, CC BY 4.0) lies at the Opera's quay, an easter egg for today's
   // harbour. Moored boats in her berth go; she loads after the city, out of the start-up path.
   await breathe();
   const GORM={x:1468,z:-256,yaw:1.134,half:[39,9]},gc=Math.cos(GORM.yaw),gs=Math.sin(GORM.yaw),inBerth=(x,z)=>{const dx=x-GORM.x,dz=z-GORM.z;return Math.abs(dx*gc-dz*gs)<GORM.half[0]+3&&Math.abs(dx*gs+dz*gc)<GORM.half[1]+3;};
   {boatRides=null; /* none left over from the city before */const bd=boatData&&await boatData;if(bd){if(city.id==='copenhagen'&&Array.isArray(bd.boats))bd.boats=nyhavnShips(bd.boats.filter(b=>!inBerth(b[0],b[1])&&!onQuaySteps(b[0],b[1],2.5))); /* and none moored in Gammel Strand's steps (copenhagen/gammel-strand.js); Nyhavn's moorings between the head and the bridge are two rows of wooden ships against the quays (copenhagen/nyhavn.js) */boats=createBoats(bd,{waterY:CPH_WATER+(sea?.group?.position?.y||0),era:city.era,models:blenderLoads?await blenderLoads.boats:{},wet:(x,z)=>inWaterPolygons(data.water,x,z),bridge:city.era===1760?(()=>{const r=new SpatialIndex((data.roads||[]).filter(r=>r?.rings?.length));return (x,z)=>!!r.at(x,z);})():null /* the big 1760 ships keep clear of bridges */});cityModel.add(boats.group);boatRides=createBoatRideSources(boats);}}
   if(city.id==='copenhagen'){const here=city;afterStart(8000,()=>city===here&&loadColouredModel('/models/boats/hdms-gorm.glb').then(g=>{if(!g||city!==here){g?.dispose();return;}const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.15}));m.name='HDMS Gorm (easter egg)';m.userData.reach=600; /* phones: her 37k triangles were drawn from any street that looks her way, a kilometre of houses between (trimDraws) */reachProps.push(m);
    m.position.set(GORM.x,(waterAt(GORM.x,GORM.z)??CPH_WATER)-.1,GORM.z);m.rotation.y=GORM.yaw;m.castShadow=true;m.receiveShadow=true;cityModel.add(m);}).catch(e=>console.warn('HDMS Gorm:',e.message)));} /* 2 MB, uncompressed: after the start, not competing with the city's download */
   harbourBath=city.id==='copenhagen'?createHarbourBath({createPeople:createInstancedPeople}):null;if(harbourBath)cityModel.add(harbourBath.group);
   {const cd=cafeData&&await cafeData;if(cd){const lanes=treeTrunks?.laneIndex;if(lanes&&!cd.laneChecked){treeTrunks.addLanes(mobilityData.roads.edges); /* the index is filled when the trees are built, which is later: filled here (an edge is taken once) */cd.tables=clearOfLanes(cd.tables,(x,z)=>lanes.distance(x,z));cd.laneChecked=true;} /* no table in a lane's path (cafes.js); the guests and the season's decorations read the same list */const c=createCafes(cd);cityModel.add(c.group);streetObstacles.push(...(c.obstacles||[]));
    // Guests standing at the café tables, chatting (two at most tables).
    /* guests sit on the tables' chairs (cafes.js: four chairs at k*90°+.4 rad, .75 m out); seated = the cycling pose with a chair for a saddle and the table for handlebars */
    const SEAT={hipY:.5,hipZ:.04,crank:0,crankR:0,crankY:0,crankZ:-.4,barX:.2,barY:.79,barZ:-.34,seated:true,lean:.1};
    const guests=[];(cd.tables||[]).forEach(([x,z,yaw],i)=>{if(i%4===3)return;for(const k of i%3===2?[0]:i%5===0?[0,1,2]:[0,2]){const a=k*Math.PI/2+.4,lx=Math.cos(a)*.8,lz=Math.sin(a)*.8,c=Math.cos(yaw),sn=Math.sin(yaw),gx=x+lx*c+lz*sn,gz=z-lx*sn+lz*c;
     guests.push({x:gx,z:gz,heading:Math.atan2(gx-x,gz-z),pose:'cycle',bike:SEAT,seated:true,walking:false,talkable:true});}});
    if(guests.length){const cx=guests.reduce((s,g)=>s+g.x,0)/guests.length,cz=guests.reduce((s,g)=>s+g.z,0)/guests.length;cafeGuests=createInstancedPeople(guests,{name:'Café guests',center:{x:cx,z:cz},seed:501});cityModel.add(cafeGuests.group);}}}
   {const sd=stallData&&await stallData;if(sd){const onLane=stallSkip(mobilityData?.roads?.edges||[],cph?.raceStarts?.()||[]); // not where coaches drive, nor round a race's start
     const st=createStalls(sd,{skip:onLane,model:await loadColouredModel('/models/props/market-stall.glb').catch(()=>null) /* Daniel's food stand (CC BY bpcrews) where it loads */});cityModel.add(st.group);rangedProps.push(st.update);streetObstacles.push(...st.obstacles);
    if(st.people.length){const cx=st.people.reduce((a,p)=>a+p.x,0)/st.people.length,cz=st.people.reduce((a,p)=>a+p.z,0)/st.people.length;cafeGuests=createInstancedPeople(st.people,{name:'Market people',center:{x:cx,z:cz},seed:1760});cityModel.add(cafeGuests.group);}}}
   {const rd=railData&&await railData;if(rd){if(data.cuttings?.length){const n=levelCuttings(terrain(),data.cuttings);if(n)console.info('Railway cuttings: height field made the floor\'s at',n,'samples');} /* before any house down in a cutting is settled on the ground (tiles load later) */const cut=data.cuttings?.length?createRailCuttings({cuttings:data.cuttings},groundAt):null;if(cut){cityModel.add(cut.group);streetObstacles.push(...cut.obstacles); /* into the world's solids with the street furniture: the world is made just below */console.info('Railway cuttings',cut.rings.length,JSON.stringify(cut.count));} /* the cutting north of the Central Station: ballast, a balustrade on its rim, tunnel mouths (copenhagen/rail-cutting.js) */if(cut)setCuts(cut.pits); /* the ground is left out inside the rim: the cutting draws its own floor and walls */cityModel.add(createRails(rd,{hidden:cut?.hidden,level:cut?.level}).group);trains=createTrains(rd);cityModel.add(trains.group);}}
   {const cm=cycleMarkData&&await cycleMarkData,surveyed=(streetSurveyData&&await streetSurveyData)?.marks||[];if(cm?.marks?.length)cityModel.add(createCycleMarks([...cm.marks,...surveyed].filter(m=>!openWater(data.water,m[0],m[1]))));} /* a track drawn a metre wider than its bridge is cut at the deck's edge (clipToShore): the bicycle painted on that metre lay on the water beside Christian IV's Bro */
   {radio?.dispose();radio=null;const rd=radioData&&await radioData;if(rd?.stations?.length){let shown='';const label=()=>{const s=radio.station?radio.stations[radio.station-1]:null;$('radio-label').textContent=s?s.name:'Radio off';};
    // The now-playing card (on screen while the radio is on: frame loop) and the top-bar label. A long CC BY credit is
    // clamped to two lines on the card, so all of it is in the tooltip too. A new station name makes the card glow.
    const paint=(name,sub='')=>{$('radio-station').textContent=name;const t=$('radio-track');t.textContent=sub;t.title=sub;$('radio-now').classList.toggle('off',!radio.station);label();if(name!==shown){shown=name;flashRadio();}};
    radio=createRadio({stations:rd.stations,initial:storedStation(),banner:paint}); // the station of your last drive (0 = off); station 1 the first time, GTA style
    $('radio-btn').hidden=false;paint(radio.station?radio.stations[radio.station-1].name:'Radio off');}else $('radio-btn').hidden=true;}
   await breathe();
   {const pd=parkedData&&await parkedData;if(pd){if(vehicleBodies)await vehicleBodies;parkedCars=createParkedCars(pd,{skip:(()=>{const bridges=new SpatialIndex(data.roads.filter(r=>/Silta/.test(r.kind||'')));return (x,z)=>!!bridges.at(x,z)||inWaterPolygons(data.water||[],x,z);})() /* none parked on bridges (Knippelsbro) or over water */,bodies:['hatchback','sedan','estate','crossover'].map(t=>({type:t,parts:vehicleBodyParts(t),spec:VEHICLE_SPECS[t]})).filter(b=>b.parts)});cityModel.add(parkedCars.group);}} /* not static obstacles: the car pushes them (parkedCars.step), walkers get their boxes (nearFurniture) */
   const mapped=furnitureData&&await furnitureData;let mappedFurniture=null;rackRides=null;
   if(mapped?.items)for(const pl of places)mapped.items=mapped.items.filter(i=>!(pl.dropFurniture||[]).some(([x,z,r])=>hypot(i.x-x,i.z-z)<r)); // replaced by the place's own lamps and masts
   if(mapped?.items&&city.id==='copenhagen')mapped.items.push(...hotdogItems());
   if(mapped?.items&&data.stations?.racks?.length){const beds=[...(data.stations.beds||[]),...(data.stations.shelters||[])].map(r=>[r]); /* and under the roofs that only shelter bicycles */mapped.items=mapped.items.filter(it=>!(it.k==='bike-rack'&&(beds.some(b=>pointInPolygon(it.x,it.z,b))||inStationBox(data.stations.boxes,it.x,it.z,.95)))); /* nor in or against a station's box of concrete: the register has two racks where Nørreport's shaft cover stands, and their bicycles stood half in its walls */{const round=bedRings(data.stations),n0=mapped.items.length;mapped.items=mapped.items.filter(it=>!(it.k==='bike-rack'&&inBeds(round,it.x,it.z,BED_ROUND)));console.info('Register racks round the station\'s bicycle beds left out',n0-mapped.items.length);} /* nor round the beds: racks and bicycles stand in the beds only (station.js BED_ROUND) */{const own=bedRings({beds:data.stations.beds});mapped.items.push(...data.stations.racks.map(([x,z,yaw])=>({k:'bike-rack',x,z,yaw,src:'placed',...(inBeds(own,x,z)?{drop:BED_FLOOR}:{})})));} /* in a bed: on its paving, not 8 cm in it (station.js BED_FLOOR) */} // a station's bicycle beds are full from edge to edge, in rows (stations.json racks): the register's single lines of racks in them go // hot-dog stands on the squares (street-food.js)
   if(city.id==='copenhagen')data.signalPosts=(await json(dataUrl('signal-posts.json')).catch(()=>null))?.posts||null; // where the signal posts stand (scripts/signal-posts.mjs): with it the photographs' signal heads are left out
   tidyFurniture(mapped,city,data,sea); // src/main-furniture.js
   await breathe();
   {const bare=mapped?.items&&cityModel.getObjectByName('Terrain ground')?.userData.heightAt;if(bare){const lawns=new SpatialIndex((data.parks||[]).filter(p=>/Nurmikko|Kenttä/.test(p.kind)&&p.rings?.[0]?.length>3));let n=0;for(const it of mapped.items){if(!it.bare)continue;const g=groundAt(it.x,it.z),b=bare(it.x,it.z);if(b==null)continue;it.drop=Math.min(0,(lawns.at(it.x,it.z)?Math.max(b,g-(touchScreen?.3:.22)):b)-g);if(it.drop<-.05)n++;}console.info(`Street furniture: ${n} items off the paving set down onto the bare ground or lawn drawn there`);}} /* furniture.json bare (scripts/furniture-ground.mjs): no street surface is drawn under them, and the bare ground lies under the height field (8 cm plus sag, 50 cm beside lawns), the mapped lawns 22 cm (phones 30): at groundAt they floated (benches, bins and lamps by the park lawns) */
   if(mapped?.items?.length){const bikeParts=blenderLoads?await blenderLoads.rackBike:null,furnitureModels=blenderLoads?await blenderLoads.furniture:{};
    mappedFurniture=createMappedFurniture(mapped,{rangeScale:touchScreen?.55:1,models:furnitureModels,rackBikes:bikeParts&&RACK_BIKE_COLOURS.map(c=>bakeColoured(bikeParts,{frame:c})).filter(Boolean),player:()=>car,mobility:()=>mobility,...wireEnds(new SpatialIndex(data.buildings||[]),mapped.poleAllowed,inNotch([...(data.arcades||[]),...roomNotches(data.shops)]),mapped.poleAllowed)});cityModel.add(mappedFurniture.group);furnitureSets=mappedFurniture;streetObstacles.push(...mappedFurniture.obstacles);bikeParts?.forEach(p=>p.geometry.dispose());knockables=combineKnockables([knockables,mappedFurniture.knockables]);rackRides=mappedFurniture.rideSourcesNear;console.info('Bicycles in racks the player can take',mappedFurniture.rackBikes);mappedFurniture.update();} // the start chunk exists for the shader warm-up
   await breathe();
   world={buildings:new SpatialIndex([...data.buildings.filter(b=>!undrawnFootprint(b)) /* footprints with nothing drawn were invisible walls (canopies, carports, building sites; today's kiosks in 1760) */,...streetObstacles.filter(o=>!o.breakable),...ads.obstacles]),roads:new SpatialIndex(data.roads.filter(r=>!/Koroke/.test(r.kind))),pavement:new SpatialIndex(data.pavement.filter(p=>!isRaisedDeck(p))) /* a raised deck (Cykelslangen) is no paving at ground level: terrain.js rideDeck */,trafficForbidden:new SpatialIndex(helsinki?[...data.pavement.filter(inHarbour),...data.roads.filter(r=>/Koroke/.test(r.kind)),...olympiaTramOnlySurfaces(data)]:data.roads.filter(r=>/Koroke/.test(r.kind))),water:data.water,noWalk:data.stations?(()=>{let rings=null;return (x,z)=>inBeds(rings||=noWalkRings(data.stations,[...wellRings(data.stationSolids),...(data.kultorvetRings||[])]),x,z);})():null /* the bicycle beds, the stairs, Kultorvet's fountain and stall: no walker's place (mobility.js groundKind). Listed at the first asking: the stairs and the square are built after the world is made. A walker stepping aside crossed the flowers' north row and the metro stair's far end (the robot's helper, 28 Dec 2026) */,kerbs:laidKerbs(data.kerbs,{joins:kerbJoinData&&await kerbJoinData,level:kerbLevelData&&await kerbLevelData,noKerb:data.stations?.noKerb,survey:streetSurveyData&&await streetSurveyData,edges:kerbEdgeData&&await kerbEdgeData})||null /* street-life.js: the kerbstones' rows, made one line where the data has them stop and start (kerb-join.js) */};
   const roadWalls=(w=>city.era===1760?cutRoadWalls1760(w):drawnRoadWalls(w,placeHidden,data.stations?.off))((roadWallData&&await roadWallData)||[]);if(roadWalls.length){world.buildings.add(roadWalls);world.laneWalls=roadWalls;}world.shutLanes=(shutLaneData&&await shutLaneData)||null;world.pedestrianLanes=(pedestrianLaneData&&(await pedestrianLaneData)?.spots)||null; /* walls the model draws down to the road where the footprints stop at the kerb: drove through (the car and traffic); solid, and lanes through them routed round (markWalledLanes) */
   if(cph&&mapped?.items?.length)cph.setFurniture?.(mapped.items,{clear:(x,z)=>!world.roads.at(x,z)&&!world.buildings.at(x,z)&&!inWaterPolygons(data.water||[],x,z),geometry:blenderLoads?await blenderLoads.can:null});await breathe(); // pant: cans by the benches, bins and stands
   // Authored characters whose surveyed spot lands inside a house (the coordinates are approximate): step them out
   // onto the nearest open pavement or quay, so they stand where you can walk up and talk to them.
   for(const p of detailPeople){if(!p.script||!world.buildings.at(p.x,p.z))continue;let best=null;
    for(let r=1;r<=30&&!best;r+=1)for(let k=0;k<24;k++){const a=k*Math.PI/12,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(!world.buildings.at(x,z)&&!world.roads.at(x,z)&&!inWaterPolygons(world.water,x,z)&&[[.8,0],[-.8,0],[0,.8],[0,-.8]].every(([dx,dz])=>!world.buildings.at(x+dx,z+dz))){best=[x,z];break;}}
    if(best){p.x=p.homeX=best[0];p.z=p.homeZ=best[1];}}
   // 1760: guns on the bastions (scripts/cannons-1760.mjs places them on the rampart tops; cannon model CC BY, see the sources),
   // loaded after the city like the warship.
   if(city.era===1760){const here=city;Promise.all([json(dataUrl('cannons.json')).catch(()=>null),loadColouredModel('/models/props/cannon.glb')]).then(([list,g])=>{if(!list?.length||!g||city!==here){g?.dispose();return;}
    const im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.3}),list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
    list.forEach(([x,,z,yaw],i)=>im.setMatrixAt(i,m.compose(v.set(x,groundAt(x,z)+RAMPART_DRAPE,z), /* on the raised rampart, not the build script's height */q.setFromAxisAngle(UP,yaw),one)));im.name='Rampart cannons';im.castShadow=true;im.receiveShadow=true;im.computeBoundingSphere();cityModel.add(im);{g.computeBoundingBox();const {min,max}=g.boundingBox,cx=(min.x+max.x)/2,cz=(min.z+max.z)/2;addSolids(list.map(([x,,z,yaw],i)=>solidBox({id:`cannon-${i}`,name:'cannon',x:x+cx*Math.cos(yaw)+cz*Math.sin(yaw),z:z-cx*Math.sin(yaw)+cz*Math.cos(yaw),width:max.x-min.x,depth:max.z-min.z,yaw})));} /* solid: the coach drove through the guns on the bastions you can drive over */{const r=rangeInstances(im,list.map(([x,,z])=>[x,z]),320);rangedProps.push(p=>r.update(p));}}).catch(e=>console.warn('Cannons:',e.message));}
   if(city.era===1760){const gateNames=/Vesterport|Nørreport|Østerport/,lm=data.landmarks||[];periodLife=createPeriodLife({city,world,animalModels:await loadColouredModels('/models/animals/',['pig','hen','goose']),propModels:await loadColouredModels('/models/props/',['farm-wagon','covered-wagon','barrel','crate','watchman','spinner']),water:data.water,squares:lm.filter(l=>!gateNames.test(l.name)&&!/^(Little Mermaid|Langelinie)$/.test(l.name)),gates:lm.filter(l=>gateNames.test(l.name)),bare:cityModel.getObjectByName('Terrain ground')?.userData.heightAt,parks:data.parks||[],walks:mobilityData?.walks});cityModel.add(periodLife.group);squarePeople=periodLife.people;knockables=combineKnockables([knockables,...periodLife.knockables]);console.info('1760 life',periodLife.group.userData);}
   else if(city.id==='copenhagen'){periodLife=createSquareCrowds({world,water:data.water,places:squares(data.landmarks) /* not the stations' starts: points in a car lane (landmarks.js) */,avoid:hotdogItems(),trees:data.trees||[]});cityModel.add(periodLife.group);squarePeople=periodLife.near;if(crowdShare<1)periodLife.thin(crowdShare); /* the last quality step, taken before the crowd was made (a phone that starts with it) */} /* the blue cycle crossings guessed from the track polygons are gone (2026-12-23): one ran 30 m through a junction at Lille Langebro with a kerbed island standing on it, and blue on the road was reported as odd for the third time */
   if(city.id.startsWith('copenhagen')){parkGeese=createParkGeese({parks:data.parks||[],water:data.water||[],clear:(x,z)=>!world.roads.at(x,z)&&!world.buildings.at(x,z)&&!inWaterPolygons(data.water||[],x,z),model:blenderLoads?await loadColouredModel('/models/animals/goose.glb'):null,count:city.era===1760?6:14,seed:city.era===1760?17:7});cityModel.add(parkGeese.group);console.info('Park geese',parkGeese.count);}await breathe(); // geese on the park lawns (park-geese.js)
   world.cameraBuildings=new SpatialIndex([...data.buildings.filter(b=>!undrawnFootprint(b)),...roadWalls,...(city.era===1760&&landmarks?landmarks.obstacles:[])]);world.sightBuildings=world.cameraBuildings; // mapped buildings only: the camera boom and the police surge's line of sight ignore street furniture
   const marketCameraObstacles=new SpatialIndex((market.stalls||[]).map(s=>solidBox({x:s.x,z:s.z,width:s.w+.5,depth:s.d+.5,yaw:s.facing||0})));
   world.travelCameraBuildings={at:(x,z,skip)=>world.cameraBuildings.at(x,z,skip)||marketCameraObstacles.at(x,z,skip)||walkPiers.at(x,z,skip)}; /* skip: the footprints the walker stands in (travelCameraPose) */ // walking cameras must stay outside canopy roofs and counters, and out of a covered walk's piers
   world.collisionBuildings=world.cameraBuildings;
   {const walls=new SpatialIndex([]),here=city;world.driveCameraBuildings={at:(x,z,skip)=>world.cameraBuildings.at(x,z,skip)||walls.at(x,z,skip)};if(city.id.startsWith('copenhagen'))json(dataUrl('camera-walls.json')).then(s=>{if(city===here&&s?.length)walls.add(cameraWallStrips(s));}).catch(()=>{});} // the drive camera's boom also keeps off the drawn walls that stand clear of the footprints (scripts/road-walls.mjs): camera only, not collision
   if(city.id==='copenhagen'){const here=city;json(dataUrl('kk-footprints.json')).then(list=>{if(city===here&&list?.length){const off=new Set(data.stations?.off||[]);world.cameraBuildings.add(off.size?list.filter(f=>!off.has(f.id)):list);}}).catch(()=>{});json(dataUrl('house-slots.json')).then(s=>{if(city===here&&s?.slots?.length)world.cameraBuildings.add(s.slots.map((r,i)=>({id:'house-slot-'+i,slot:true,height:6,rings:[[[r[0],r[1]],[r[2],r[3]],[r[4],r[5]],[r[6],r[7]]]]})));}).catch(()=>{}); /* the slots between two houses that are no way through, plugged for feet, cars and the camera (scripts/house-slots.mjs) */json(dataUrl('collision-trim.json')).then(trim=>{if(city!==here||!trim)return;const seen=new Map();for(const b of data.buildings){const k=seen.get(b.id)||0;seen.set(b.id,k+1);const r=trim[k?`${b.id}#${k}`:b.id];if(r===undefined)continue; /* a few ids repeat: id#1, id#2 in city.pack order */if(r){b.rings=r;b.bbox=bounds([r.flat()]);}else b.disabled=true;}notchArcades(data.buildings,[...(data.arcades||[]),...roomNotches(data.shops)]); /* the trimmed outline replaces the notched one: the covered walk is cut out of it again, or feet stop at its columns */}).catch(()=>{});} // the city model's own houses with no mapped footprint (scripts/kk-collision.py): the car drove into them. collision-trim (scripts/collision-trim.py): mapped footprints cut back to the drawn house where they ran into the street, invisible walls (a smaller box stays inside the indexed cells)
   world.objects=new WorldObjects([...streetObstacles,...ads.obstacles,...breakableSigns.bodies]);if(world.pendingSolids){world.objects.add(world.pendingSolids);world.pendingSolids=null;} // solids that loaded first (the 1760 cannons)
   if(city.id==='copenhagen'){const cd=cafeData&&await cafeData;if(cd){const ny=createNyhavn(groundAt,{tables:cd.tables,houseAt:(x,z)=>!!world.buildings.at(x,z)});cityModel.add(ny.group);world.objects.add(ny.obstacles);}} // Nyhavn: the smooth bands in the cobbles, an awning on the front behind each column of tables and a planter before it (copenhagen/nyhavn.js); here, where the houses can be asked for
   cityModel.traverse(object=>{if(object.worldObjects)world.objects.add(object.worldObjects);});await breathe();
   // ?start=<name> picks any start on the city map (fuzzy, accent-insensitive).
   // Y keeps your spot in the other century, but a quay of today can be harbour in 1760 (and a street can be a house):
   // land at the nearest named place instead, so the car (and R, which returns to the start) isn't stuck in the water.
   let arrival=firstStart;if(eraArrival?.to===city.id){const {x,z}=firstStart,probe={x,z,heading:firstStart.heading??0,...(city.era===1760?{front:3.3,back:3}:{})},wet=(a,b)=>!world.roads.at(a,b)&&inWaterPolygons(world.water||[],a,b),open=!world.buildings.at(x,z)&&!wet(x,z),wedged=carSamples(probe).some(([a,b])=>world.collisionBuildings.at(a,b)||wet(a,b))||!!world.objects.overlap(probe);
    /* the street is open but the car's body is not (a corner in a house of the other century, or the coach's longer nose): the nearest clear lane spot within 60 m (12 of 1,500 spots driven today wedged the 1760 coach) */
    if(open&&wedged){const p=clearLaneSpot(probe,mobilityData.roads.edges);if(p)arrival={...firstStart,x:p.x,z:p.z,heading:p.heading};}
    if(arrival===firstStart&&(!open||wedged)){const d=l=>hypot(l.x-x,l.z-z);arrival=[...data.landmarks].sort((a,b)=>d(a)-d(b))[0]||firstStart;afterStart(1500,()=>toast(`That spot was ${city.era===1760?'harbour or houses in 1760':'built over by now'}: you arrive at ${arrival.name}.`));}}
   setStart(arrival);history.replaceState(null,'',startUrl(location,city,arrival));
   progress(58,'Preparing the driving map');await new Promise(r=>setTimeout(r,30));drawMapBase();await breathe();if(city.id.startsWith('copenhagen')&&!CINEMATIC&&!FIXED&&!/[?&]nooverview\b/.test(location.search)){try{const t0=performance.now();overviewGround=createOverviewGround();console.info('Start overview map drawn in',Math.round(performance.now()-t0),'ms, the sun at',Math.round(sun.position.x-sun.target.position.x),Math.round(sun.position.y-sun.target.position.y),Math.round(sun.position.z-sun.target.position.z));}catch(e){console.warn('Start overview map',e);}} // the start overview's map of the same polygons (a third of a second: here, under the progress bar, not when the card opens)
   progress(68,'Loading buildings and textures');focus.set(car.x,0,car.z);await Promise.all([ensureCityModel(),updateTiles()]);
   if(vehicleBodies)console.info('Blender car bodies',await vehicleBodies);
   if(city.id==='copenhagen'){seasonCafes=cafeData;const season=currentSeason();if(season!=='halloween'&&!CINEMATIC)wantDrawnWalls(null); /* no pumpkins: the street walls noted so far are let go and no more are kept (seasons.js) */if(season){const cd=cafeData&&await cafeData;seasonal=createSeasonalDecor(season,{avoid:hotdogItems(),phone:touchScreen,bare:cityModel.getObjectByName('Terrain ground')?.userData.heightAt,buildings:data.buildings,world,places:data.landmarks||[],cafes:cd?.tables||[],walks:data.pavement||[],pumpkins:blenderLoads&&season==='halloween'?await blenderLoads.pumpkins():null,trees:data.trees||[],things:mapped?.items||[]});cityModel.add(seasonal.group);seasonSolids();console.info('Season',season,seasonal.stats);}}
   await breathe();
   let walkerWalks=null;if(city.id.startsWith('copenhagen')&&mobilityData?.walks){const t0=performance.now(),houses=[...data.buildings.filter(b=>!undrawnFootprint(b)),...(data.stationSolids||[])];if(city.id==='copenhagen')houses.push(...pladsFolds().map(F=>({id:'israels-plads-'+F.id,rings:[F.outline]})));if(city.id==='copenhagen')houses.push({id:'gammeltorv-fountain',rings:[caritasRing()]}); /* nor through Gammeltorv's fountain (copenhagen/gammeltorv.js) */if(city.id==='copenhagen')houses.push({id:'city-hall-terrace',rings:[terraceRing()]},...squareWalkRings(data.buildings)); /* nor across the City Hall's terrace, through the metro's glass on Rådhuspladsen or the Dragon Fountain's pool */ /* and Israels Plads' two folds: a footway mapped across one would be walked inside it */ /* and the stations' wells, towers and lift: walkers crossed Nørreport's lift ("people can pass through that wall") */attachWalkWide(mobilityData.walks,mobilityData.walkWide); /* squares and pedestrian streets: room for the walkers to spread (before any edge is cut or dropped) */if(mobilityData.walkerCut){const c=cutWalksAtKerbs(mobilityData.walks,mobilityData.walkerCut);walkerWalks=c.walks;if(data.stations){const bent=walksRound(walkerWalks,[...bedRings(data.stations).map(b=>b.ring),...wellRings(data.stationSolids) /* and the stairs: a footway that clipped a stair's head by half a metre was walked as mapped (the metro's stair in the pedestrian Frederiksborggade, 27 Dec 2026) */,...(data.kultorvetRings||[])]);console.info('Footways taken round the station\'s bicycle beds and Kultorvet\'s fountain and stall',bent);} /* before the next line: a footway bent into a tower or a lift goes like any other through a house */dropWalksThroughBuildings(walkerWalks,houses);console.info('Walkers\' footways cut to the pavement',c.km,'km');} /* the walkers' graph only: the on-foot GPS keeps the full one (mobility-pack.js cutWalksAtKerbs) */const n=dropWalksThroughBuildings(mobilityData.walks,city.era===1760&&landmarks?[...houses,...landmarks.obstacles]:houses);console.info('Footway edges through drawn houses dropped',n,Math.round(performance.now()-t0)+' ms');if(data.stationDoors?.length)console.info('Ways into shops for the walkers',shopSpurs(walkerWalks||mobilityData.walks,data.stationDoors)); /* people go into the kiosks, stand at the counter and come out (Daniel, 25 Dec: "have people going inside and buying stuff") */{const t1=performance.now(),cut=trimDeadEndsAtHouses(mobilityData.roads,new SpatialIndex(houses),{data:mobilityData,keys:ROAD_EDGE_LISTS} /* the lists with one entry per street lose the dropped streets' entries, or none of them is attached: the traffic counts, the speed limits and the cyclists' riding lines (mobility.js ROAD_EDGE_LISTS) */);console.info('Road dead ends at a house cut back',cut,Math.round(performance.now()-t1)+' ms');}} /* today's map too: 429 driveways and courtyard gates cut back, 109 short ones gone with their way back */ /* the coach turned at a driveway's end with its front in the wall (mobility-pack.js) */ /* walkers walked through Christiansborg's wings and the Thorvaldsen Museum's façade (paths mapped through passages the model draws shut) */
   await breathe();
   progress(88,'Loading traffic and pedestrians');setCrowdRoads(world.roads);mobility=helsinki?new Mobility(correctHarbourLanes(mobilityData),world,{stationCars:16,corridorCars:HARBOUR_CORRIDOR_CARS,corridor:harbourCorridor(world.roads)}):new Mobility(offDecks(walkerWalks?{...mobilityData,walks:walkerWalks}:mobilityData),world,city.era===1760?{cars:touchScreen?16:20,people:touchScreen?170:320,walkSpawn:130,walkRecycle:220,streetWalking:true /* no pavements in 1760: people walk in the street and give way to coaches */}:city.id==='copenhagen'?{cars:touchScreen?56:72,people:touchScreen?150:300,walkSpawn:130,walkRecycle:220}:undefined /* phones: ~25% fewer (people were ~280k triangles, traffic the biggest script cost) */ /* Copenhagen: walkers kept close, so streets in view are not empty */);mobility.reset(car);angryDrivers=createAngryDrivers({vehicleOf:a=>streetLife?.traffic?.vehicleOf(a)});scene.add(angryDrivers.group);mobility.onCrash=a=>{if(city.era!==1760)angryDrivers.trigger(a,mobility.time);}; /* a car's driver gets out; a coach's coachman stays up on the box */await breathe();streetLife=createStreetLife(scene,mobility,{paintedMarkings:city.era!==1760,bikeSignals:city.id==='copenhagen',signalPosts:data.signalPosts,mappedSignalNear:mappedSignalNear(mappedFurniture),registerMarkings:roadMarkingData&&await roadMarkingData,kerbRange:PHONE?170:320 /* a kerbstone is 16 cm high: under a pixel past this */});{const here=city,names=city.era===1760?['W_Medieval','R_Coat_Red','R_Domostroj','R_Coat_Blue','R_Coat_Brown','R_Coat_Green','W_Victorian','W_Merchant','M_Shipboy','M_Sailor1','M_Sailor2','M_Sailor3','M_Sailor4','M_Sailor5','M_Sailor6','R_Mysli']:['M_Casual_2','W_Casual','M_Suit','W_Formal','M_Casual_Hoodie','W_Suit','M_Worker','W_Worker','M_Punk','R_CoolMan','M_Pmariano'];travelRenderer.setRigged(null);setBakedPeople(null);cphCastFrom=null;if(city.id.startsWith('copenhagen')&&!/[?&]procedural/.test(location.search)){peopleLoading=true;Promise.all([loadPeopleModels('/models/people/',names),here.era!==1760&&(/[?&]people=real/.test(location.search)||!touchScreen&&!/[?&]people=old/.test(location.search))?loadPeopleModels('/models/people/',REAL_PEOPLE):null]).then(([lib,real])=>{if(lib&&city===here&&streetLife){const walkLib=real||lib,walkPick=real?a=>((Math.imul(a.id+1,2654435761)>>>0)%real.models.length)%Math.min(real.models.length,PEOPLE_RANGE.kinds):a=>pick(a),rideAs=real?a=>((Math.imul((a.rider??0)+7,2654435761)>>>0)%real.models.length)%Math.min(real.models.length,PEOPLE_RANGE.kinds):a=>riderPick(a); /* the street's walkers are the pictured people (X_*, people-looks.js REAL_PEOPLE): a test behind ?people=real that Daniel said yes to on 29 Dec, and on a computer the rule since he said yes to that too the same day (?people=old: the others). On a touch screen only with ?people=real: not measured on a phone yet. Since round 76 the squares' people, café guests, shop assistants and riders are these people too (people-poses.js knows their skeleton); statues and the player keep the others */const kindsNow=()=>Math.min(lib.models.length,PEOPLE_RANGE.kinds),pick=a=>{const mix=here.era===1760?PERIOD_MIX:TODAY_MIX;return mix[(Math.imul(a.id+1,2654435761)>>>0)%mix.length]%kindsNow();} /* one character a walker, near and far: the far ones were wrapped to PEOPLE_RANGE.kinds, the near ones not */,riderPick=a=>TODAY_MIX[(Math.imul((a.rider??0)+7,2654435761)>>>0)%TODAY_MIX.length]%kindsNow();
     redressPeople=()=>{if(city!==here||!streetLife)return;streetLife.dress((a,i)=>lookLike(walkLib.models[walkPick(a)]?.name,5003+(a.id??i)*11));if(here.era!==1760)cyclistRenderer?.dress?.((a,i)=>lookLike(walkLib.models[rideAs(a)]?.name,9001+i*17,{pram:false,extra:{accessory:null}}));};redressPeople(); /* a woman who ran from the car turned into a man: the plain figure had a look of its own */
     streetLife.setSkinned(createSkinnedCrowd(walkLib,{max:touchScreen?5:10,range:touchScreen?30:45,pick:walkPick,onWalker:(a,look,w)=>drawLooseDog(w,look)}));streetLife.setBaked(createBakedCrowd(walkLib,{range:touchScreen?70:140,capacity:touchScreen?14:36,pick:walkPick,onWalker:(a,look,w)=>drawLooseDog(w,look)}));setBakedPeople(walkLib,{range:touchScreen?45:90,dress:here.era===1760?null:(name,p)=>lookLike(name,7001+(p.crowdIndex??0)*13,{pram:false,extra:{accessory:null}})}); /* the squares' and stalls' people, café guests, shop assistants: the same people as the street's. dress: their plain figure (far off, knocked down) and their voice are the character's; 1760 keeps the dress it was given */if(here.era!==1760)cyclistRenderer?.setBaked?.(createBakedPeople(walkLib,{set:'ride',capacity:touchScreen?5:10,range:touchScreen?60:140,pick:rideAs,name:'Baked cyclists'}));}if(city===here){cphCastFrom=here.id==='copenhagen'?lib:null;const n=cphCastFrom&&cphMonuments?cphMonuments.setModels(lib):0;if(n)console.info('Monuments: figures cast from the character models',n);}console.info('Rigged people',lib?lib.models.map(m=>m.name).join(' '):'not loaded');if(lib&&city===here)travelRenderer.setRigged(lib,here.era===1760?'R_Coat_Blue':'M_Casual_Hoodie',here.era===1760?[]:[{from:'#47375b',to:'#d65f39',above:.2},{from:'#47375b',to:'#2b2b2b'}]); /* the player in their own colours: an orange hoodie today (the procedural figure's shirt), in 1760 Daniel's coat in blue (no walker wears it) */}).finally(()=>{if(city===here)peopleLoading=false;});}} /* rigged walkers nearest the camera (?procedural keeps the old figures) */streetLife.update(0,car);if(city.era===1760){streetLife.traffic.group.visible=false;for(const a of mobility.cars){a.halfLength=COACH_HALF_LENGTH;a.halfWidth=COACH_HALF_WIDTH;}mobility.recoverKnocked=4; /* a coach and pair is 6.6 m: spaced as such, not as a car */coaches=createCarriageTraffic(mobility.cars);scene.add(coaches.group);}world.objects.add(breakableSigns.bodies); // 1760: the traffic is coaches and horses
   if(mobility.shutLanes)console.info('Robot driver\'s list:',mobility.shutLanes,'lanes shut to traffic');
   if(mobility.pedestrianLanes)console.info('Pedestrian streets:',mobility.pedestrianLanes,'lanes kept clear of traffic');
   trafficCars=city.era===1760?[]:mobility.cars.map(actor=>{const visual=streetLife.traffic.vehicleOf(actor);return {id:`traffic-${actor.id}`,label:visual?.type==='taxi'?'Taxi':'Car',actor,visual:{type:visual?.type||'sedan',paint:visual?.paint.getStyle()},claim(){if(actor.playerTaken||actor.edge===null||Math.abs(actor.speed)>1.2)return false;actor.playerTaken=true;actor.edge=null;actor.speed=0;return true;},release(){delete actor.playerTaken;}};});
   await breathe();
   if(city.id.startsWith('copenhagen'))setPoliceLettering('POLITI');police=new PoliceSimulation(mobility.roads,world);if(city.id==='copenhagen'&&mobilityData?.walks)police.setWalks(mobilityData.walks); /* today's officers follow you on foot along the full footway graph (police.js FOOT_CHASE); the walkers' copy is cut at every kerb */police.relaxed=city.id.startsWith('copenhagen');if(city.era===1760)police.report=()=>false;/* no motor police in 1760 */policeRenderer=createPoliceRenderer(scene,police);police.onIncident=(...incident)=>finale.incident(...incident);roadblock=createRoadblock(scene,{world,police,carModel:carGroup,playerLook:travelRenderer.look,isVisible:trafficInView,eye:()=>camera.position,obstacles:()=>[...mobility.cars.filter(c=>c.edge),...(tramSim?.bodies||[]),...(buses?.bodies||[]),...travel.parkedBodies(),...police.obstacles],onWarning:message=>toast(message,{important:true})});
   // Copenhagen has no street trams: its trams.json holds the S-train route relations, which run through the
   // Boulevard tunnel; drawn as tram track they laid rails and contact wire across Nørreport at street level.
   await breathe();
   tramSim=new TramSimulation(tramData,world);tramSim.reset(car);tramRenderer=createTramRenderer(scene,tramSim);tramRenderer.update(car);
   await breathe();
   cyclists=city.id==='copenhagen'?new CityCyclists(mobility.roads,world,touchScreen?36:64,undefined,{parked:parkedCars?(x,z,r)=>parkedCars.near(x,z,r):null,walks:mobilityData?.walks,cars:()=>mobility.cars /* riders wait for a car across their way */,red:e=>!signalGreen(e,mobility.time) /* and for a red light */} /* walks: the way onto Cykelslangen (a cycle-only link) */):new Cyclists(data,helsinki?8:0); /* the riders follow Helsinki's harbour cycleway: elsewhere (1760, Tampere) 8 stood at NaN, posed and drawn every frame */cyclistRenderer=createCyclistRenderer(scene,cyclists);cyclistRenderer.update(car);await breathe();
   npcScooters=new ScooterRiders(mobility.walks,world,city.id.startsWith('copenhagen')?{count:0}:undefined);npcScooters.reset(car);npcScooterRenderer=createScooterRiderRenderer(scene,npcScooters);npcScooterRenderer.update(car);
   birds=createBirds(data,{colonies:birdColonies});cityModel.add(birds.group);
   safeBirdFlight=createBirdFlightClearance({buildings:world.cameraBuildings,stalls:market.stalls||[],water:world.water});
   marketShop=new MarketShop({stalls:market.stalls||[]});if(marketShop.stalls.length)marketShopRenderer=createMarketShopRenderer(cityModel,marketShop.stalls); // only where the city has market stalls
   // Bystanders react to a pedestrian hit: graph walkers through mobility, free crowds directly (crowd-reaction.js).
   {const walkers=new Set(mobility.people);crowd=createCrowdReaction({phones:city.era!==1760,sight:world.sightBuildings,scare:(a,from,s)=>walkers.has(a)?mobility.scare(a,from,s):a.scared={x:from.x,z:from.z,left:s},hold:(a,s)=>walkers.has(a)?mobility.hold(a,s):a.heldFor=s});
    impacts.onHit=e=>crowd.alarm(e,[mobility.people,detailPeople,squarePeople]);}
   await breathe();
   progress(94,'Preparing buses');buses=await createBusSystem(scene,world,car);
   // Lanes know the tram tracks and buses the junction signals; respawn traffic clear of trams and buses.
   transitQueue.splice(0).forEach(addTransit);mobility.attachTrams(tramSim);mobility.attachBuses(buses.simulation);buses.reset(car,tramSim.obstacles);mobility.externalBodies=transitBodies();mobility.reset(car);
   // Shader programs compile now, behind the loading screen (in parallel where the GPU offers it), instead of
   // stalling frames the first time each material comes into view while driving. Capped so a slow GPU still starts.
   await breathe();
   progress(98,'Warming up shaders');{const shown=[];scene.traverse(o=>{if(!o.visible){o.visible=true;shown.push(o);}}); /* hidden things too (night lamps, rain, far versions): compiled now, not mid-drive */holdDraw=Infinity; /* nothing is drawn meanwhile: a frame with everything shown was 16 million triangles (every pooled bin and parked bicycle at full count) */await Promise.race([compileSafe(scene,camera).catch(()=>{}),new Promise(r=>setTimeout(r,6000))]);for(const o of shown)o.visible=false;holdDraw=0;}
   progress(100,'Ready');
   {const head=el=>()=>english(el.querySelector('h3'))+'|'+english(el.querySelector('.cph-go')).split('·')[0];for(const id of ['cph-job','cph-saga']){const el=$(id);if(el)touchTucks.add(el,'left',head(el),()=>id==='cph-saga'?'SAGA':/race/i.test(english(el.querySelector('.cph-kick')))?'RACE':'JOB',()=>!!el.querySelector('.cph-timer,.cph-race-time,.cph-low')||/Deliver to/.test(english(el)));} /* a running clock keeps its card out */touchTucks.add($('radio-now'),'right',()=>english($('radio-station')),()=>'RADIO');}
   {const names=new Set(['Mapped street furniture','Railway tracks','Mapped lawns (under the surfaces)','Helsinki harbour water and quays','Centre-line dashes','Terrain ground','Granite kerbstones']);cityModel.traverse(o=>{if(names.has(o.name))still(o);});} // placed once and never moved: out of the per-frame matrix walk (still-matrices.js)
   ready=true;track('ready',{seconds:bucket(performance.now()/1000)});carGroup.visible=true;marker.visible=true;loadingScreen.ready(startPoint.name);readyOpen();{let on=!CINEMATIC&&city.id==='copenhagen';try{on=on&&localStorage.getItem('cph-sound')!=='0';}catch{}if(on)radio?.prime();} /* the car radio connects while the start card is up (radio.js prime), unless the sound was left off */
   if(CINEMATIC)setTimeout(()=>{start();camera.layers.disable(1);let steerFrom=null;cinematic=createCinematic({ground:(x,z)=>{const g=groundAt(x,z);if(!inWaterPolygons(data.water,x,z))return g;const w=waterAt(x,z)??seaLevel();return w!==null&&w>g?w:g;}, /* over water: heights from the surface, not the bed */setCamera:p=>{inspectionCamera=p;},loaded:()=>!loadingTiles.size&&!uploads.size&&!peopleLoading&&!bakesPending(), /* the people baked before a shot plays: a bake mid-shot is a hitch */era:city.era,shots:pickShots(city.era,location.search),roads:()=>mobility?.roads,cars:()=>cineObstacles(car),clear:(x,z)=>!world?.buildings?.at(x,z),
    solid:(x,z,y)=>{const b=world?.cameraBuildings?.at(x,z);return !!b&&y<groundAt(x,z)+(b.height>2?Math.min(60,b.height):12)+.6;}, /* the lens stays out of houses (cinematic.js clearEye) */
    near:(()=>{let n=-1,index=null;const LENS=.9,round=it=>it.radius>0&&!it.rings; /* street objects within a metre of the lens: posts, signs, trunks, bins, stalls, parked cars */
     return (x,z,y,d=LENS)=>{const objs=world?.objects;if(!objs)return false; /* d: how near counts (the lens itself at 0.9 m; a shot's side is chosen with 2 m) */
      const size=objs.items.size; /* sign posts included: breakable items are in world.objects too (not in its own index) */
      if(index===null||size!==n&&cinematic?.phase!=='play'){n=size;const list=[]; /* rebuilt between shots only: never a hitch mid-shot */
       for(const it of objs.items){if(!round(it)&&!it.rings?.length)continue;const b=round(it)?[it.x-it.radius,it.z-it.radius,it.x+it.radius,it.z+it.radius]:(it.bbox||bounds(it.rings));list.push({it,b,top:it.height??(it.tree?8:3),bbox:[b[0]-2.2,b[1]-2.2,b[2]+2.2,b[3]+2.2]});}
       index=new SpatialIndex(list,8);}
      const g=groundAt(x,z);for(const e of index.near(x,z)){const it=e.it;if(it.disabled||it.playerTaken||it.knocked||it.state==='down'||it.state==='flying')continue;if(y>g+e.top+.4)continue;
       if(round(it)?hypot(x-it.x,z-it.z)<it.radius+d:x>e.b[0]-d&&x<e.b[2]+d&&z>e.b[1]-d&&z<e.b[3]+d)return true;}
      return false;};})(),
    setSky:name=>{if(look&&look.name!==name)look.set(name,{instant:true});},setSeason:name=>{switchSeason(name).catch(e=>console.warn('Season switch failed',e));},hud:cineHud,clearRoute:points=>parkedCars?.hideAlong?.(points),wait:(w=>w>0?[w,w]:[2.5,14])(+new URLSearchParams(location.search).get('cinewait')||0), /* ?cinewait=0.6: start each shot without waiting for the tiles (headless checks) */find:name=>{if(name.startsWith('tree:'))return seasonal?.anchors?.[name.slice(5)]||null;const p=detailPeople.find(p=>p.script===name);return p?[p.x,p.z]:null;}, /* tree:<square>: where its Christmas tree stands (seasons.js) */
    teleport:(x,z,heading)=>{if(heading===undefined){let best=null,d=Infinity;for(const n of mobility?.roads?.nodes||[]){const q=(n[0]-x)**2+(n[1]-z)**2;if(q<d){d=q;best=n;}}if(best)[x,z]=best;}setStart({name:'Cinematic',district:city.name,x,z,heading:heading??0});steerFrom=null;car.cinematic=true;},
    place:(x,z,heading,speed)=>{const turn=steerFrom===null?0:Math.atan2(Math.sin(heading-steerFrom),Math.cos(heading-steerFrom));steerFrom=heading;car.steer+=(Math.max(-1,Math.min(1,turn*12))-car.steer)*.25;car.distance=(car.distance||0)+hypot(x-car.x,z-car.z);car.x=x;car.z=z;car.heading=heading;car.speed=speed;car.cinematic=true;}});
    cinematic.start();window.__cine=cinematic;if(FIXED)window.__cineFrame=(n=1,draw=true)=>{for(let k=0;k<n;k++){fixedNow+=1000/FIXED;fixedCall=true;skipRender=!draw||k<n-1&&draw==='last';try{frame(fixedNow);}finally{fixedCall=false;skipRender=false;}}return cinematic.debug;};},400); /* ?cinematic: trailer shots (cinematic.js); ?fixed=30: window.__cineFrame() steps them for a frame-by-frame capture */
   if(!helsinki)$('boot-place-label').textContent=`Your starting point in ${city.name}`;
   startPicker=createStartPicker({starts:data.landmarks,current:startPoint,onChange:l=>{overview?.lookAt(l.x,l.z);previewStart(l);}});
   if(city.id.startsWith('copenhagen'))bigMap=createBigMap({base:()=>mapCache,view:()=>mapView,landmarks:()=>data.landmarks,player:()=>car,targets:()=>cph?.minimapTargets()||[],route:()=>cph?.route?.(),onTravel:travelTo,radius:()=>RADIUS});
   const menu=$('landmark-buttons');data.landmarks.forEach((l,i)=>{const b=document.createElement('button');b.textContent=`${i+1}  ${l.name}`;b.addEventListener('click',()=>visitStart(l,b));menu.append(b);});
   updateDataCounts();
   cityDialogs(city,extensions,helsinki,$); // src/main-page.js
   if(city.id.startsWith('copenhagen')&&CITIES[city.id==='copenhagen'?'copenhagen-1760':'copenhagen']){const b=$('era-btn');b.hidden=false;$('era-label').textContent=city.id==='copenhagen'?'1760':'Today';{const m=document.querySelector('[data-action="era"]');if(m){m.hidden=false;$('mobile-era-value').textContent=city.id==='copenhagen'?'1760':'Today';}}b.addEventListener('click',()=>{if(!ready||police?.busted||started&&paused)return;eraJump();$('world').focus();});} // also from the welcome card, which says "Press Y"
   if(eraArrival?.to===city.id&&eraArrival.look){try{look.set(eraArrival.look,{instant:true});}catch{}} // the time of day and weather carry over
   if(eraArrival?.to===city.id){showEraCard(city.era===1760?'1760':'today',true);setTimeout(()=>{if(!started)start();},300);} // arriving from the other century: straight into the game
   else if(city.id.startsWith('copenhagen')&&!/[?&]nooverview\b/.test(location.search))enterOverview(); // the city from above, to choose where to start
   if(requestedStart&&!pickStart(data.landmarks,requestedStart))toast(`No start called “${requestedStart}”. Starting at ${firstStart.name}.`);
   installMapillaryAttribution(city);
   {const a=document.createElement('a');a.href='/THIRD_PARTY_LICENSES.txt';a.textContent='Open-source software notices ↗';a.target='_blank';a.rel='noreferrer';document.querySelector('#sources-dialog .source-links').append(a);}
   helpTexts(city,touchScreen,finale,$); // src/main-page.js
   const helpGrid=document.querySelector('#help-dialog .help-grid');if(helpGrid)$('pause-controls').append(helpGrid.cloneNode(true));
   updateHUD(0);
   // Read-only diagnostics for smoke tests and performance inspection.
   window.openCityDrive={robotDrive:async(options={})=>(await import('./robot-driver.js')).driveLanes({world,edges:mobility.roads.edges,...options}), /* the robot driver: every lane driven with the car's own physics, a list of where it does not get through (robot-driver.js; loaded only when called) */getState:()=>({ready,started,paused,mapOpen,photoMode,captureMode,frame:{...captureFrame},pixelRatio:renderer.getPixelRatio(),quality:{level:governor.level,ao:!!post?.options.ao,bloom:!!post?.options.bloom,msaa:post?.targets.scene.samples||0,shadow:sun.shadow.mapSize.x},highCamera,chaseCamera,camera:{type:camera.type,height:camera.position.y,heading:cameraHeading,look:cameraLook},surface:surfaceNow,angryDrivers:angryDrivers?.snapshot()||[],rumble:{bob:rumbleNow.bob,roll:rumbleNow.roll,pitch:rumbleNow.pitch,intensity:rumbleNow.intensity,carY:carGroup.position.y,cameraY:cameraRumble[1]},harbour:harbour.group.userData,car:{...car},travel:travel.snapshot(),conversation:peopleInteraction.snapshot(),mobility:mobility.snapshot(),trams:tramSim.snapshot(),cyclists:cyclists.snapshot(),scooters:npcScooters.snapshot(),streaming:{surfaces:surfaceStreamer?.snapshot(),regions:extensionStreamer?.snapshot(),switchingStart},objects:world.objects.snapshot(),loadedRoofTiles:loadedTiles.size,loadedPhotoTiles:photoTiles.size,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,spawn:{...startPoint},counts:{buildings:data.buildings.length,roofs:roofIndex.buildings,trees:data.trees.length,trunks:{...treeTrunks?.stats}}})};
   window.openCityDrive.tiles=()=>({loaded:loadedTiles.size,levels:[...loadedTiles.values()].reduce((o,g)=>(o[g.userData.level]=(o[g.userData.level]||0)+1,o),{}),pending:[...loadedTiles.values()].filter(g=>g.userData.pending).length,waiting:detailScheduler.waiting,inFlight:detailScheduler.inFlight,uploads:uploads.size??uploads.length});
   window.openCityDrive.getLocation=currentLocation;window.helsinkiDrive=window.openCityDrive; // old name kept as an alias
   // Market stalls: state for smoke tests, and a shortcut that puts the walking player at a stall front (scripted demos).
   window.openCityDrive.market={state:()=>marketShop.snapshot(),encounter:()=>gullEncounter.snapshot(),
    // `clearView`: no other canopy right behind the customer, so the follow camera has room (good for recordings).
    stalls:()=>marketShop.stalls.map(({id,kind,x,z,w,d,facing=0},i,all)=>{const {nx,nz}=stallFrame({facing});return {index:i,id,kind,x,z,w,d,facing,clearView:all.every(o=>o===all[i]||[3,5,7,9].every(k=>{const px=x+nx*(d/2+k),pz=z+nz*(d/2+k);return Math.abs(px-o.x)>o.w/2+1||Math.abs(pz-o.z)>o.d/2+1;}))};}),
    standAt(i=0,{distance=1.2}={}){const s=marketShop.stalls[i];if(!s||travel?.mode!=='walk')return null;const {nx,nz}=stallFrame(s),p={x:s.x+nx*(s.d/2+distance),z:s.z+nz*(s.d/2+distance),heading:Math.atan2(nx,nz)};
     Object.assign(travel.actor,p,{speed:0,steer:0});car=travel.actor;cameraHeading=driveCamera.heading=p.heading;return p;}};
   const baseState=window.openCityDrive.getState;
   window.openCityDrive.getState=()=>({...baseState(),buses:buses.snapshot(),police:police.snapshot(),finale:finale.snapshot(),roadblock:roadblock.snapshot(),knockables:knockables?.snapshot(),impacts:impacts.snapshot(),crossingSigns:crossingSigns.userData,routeCrossingSigns:routeCrossingSigns.userData,places:places.map(p=>p.place),speciesTrees:speciesTrees?{...speciesTrees.stats,shown:speciesTrees.levels()}:null,details:helsinki?{terminal:terminalLife.snapshot(),market:marketLife.group.userData,university:universityLife.group.userData,senate:senateProps.group.userData,roadworks:roadworks.group.userData,furniture:furniture.group.userData,micromobility:{...micromobility.group.userData,...micromobility.knockables.snapshot()},amanda:market.group.userData.amanda,kaivokatu:kaivokatuDetails.group.userData,station:{...stationStreetLife.group.userData,extraTrafficSlots:16,activeExtraCars:mobility.cars.filter(c=>c.stationOnly&&c.edge).length}}:{}});
   if(import.meta.env.DEV){window.openCityDrive.testPoliceIncident=(kind='vehicle',id='test')=>police.report(kind,id);window.openCityDrive.testWanted=(level=5)=>police.escalate({level});}
   if(import.meta.env.DEV){window.openCityDrive.post=post;window.openCityDrive.camera=camera;} // perf/visual inspection of the post pipeline
   if(import.meta.env.DEV){window.openCityDrive.mobility=mobility;window.openCityDrive.travel=travel;window.openCityDrive.objects=world.objects;window.openCityDrive.npcScooters=npcScooters;} // tests: stage NPC cars for crash checks
   if(import.meta.env.DEV){window.openCityDrive.queues=()=>({uploads:uploads.size});window.__scene=scene;window.openCityDrive.cph=()=>cph;window.__renderer=renderer;window.openCityDrive.police=police;window.openCityDrive.tramSim=tramSim;window.openCityDrive.roadblock=roadblock;window.openCityDrive.car=()=>car;window.openCityDrive.mobileControls=mobileControls;window.openCityDrive.extensionStreamer=extensionStreamer;window.openCityDrive.streetLife=streetLife;window.openCityDrive.mobility=mobility;window.openCityDrive.travelRenderer=travelRenderer;} // tests: surge/arrest diagnostics, tram fleet A/B for frame-rate checks
   if(import.meta.env.DEV){window.openCityDrive.birds=birds;window.openCityDrive.impacts=impacts;window.openCityDrive.cyclists=()=>cyclists;window.openCityDrive.crowd=crowd;window.openCityDrive.detailPeople=()=>detailPeople;window.openCityDrive.squarePeople=()=>squarePeople;} // bird flocks: snapshot(), advance()
   if(BACKGROUND)try{const tick=new Worker(new URL('./tick-worker.js',import.meta.url),{type:'module'});tick.onmessage=()=>{if(!document.hidden||!started||paused||gameIsStopped())return;bgCall=true;try{frame(performance.now());}finally{bgCall=false;}window.openCityDrive.afterFrame?.();};}catch{} /* ?bg: hidden, no animation frame comes; a worker's timer is not slowed down as a hidden page's own is. afterFrame: a test driver's own step, for the same reason */
   if(import.meta.env.DEV){window.openCityDrive.season=()=>seasonal;window.openCityDrive.world=()=>world;window.openCityDrive.buses=()=>buses;window.openCityDrive.carriage=()=>carriage;}if(import.meta.env.DEV)window.openCityDrive.scene=scene; // perf inspection: triangle/draw breakdown by object
   // Repeatable street-level debug viewpoints; absent from production builds.
   if(import.meta.env.DEV)window.openCityDrive.inspectView=({x,z,heading=0})=>{
    inspectionCamera=null;
    if(![x,z,heading].every(Number.isFinite)||!insidePlayable(x,z)||world.buildings.at(x,z)||(!world.roads.at(x,z)&&!world.pavement.at(x,z)))throw Error('Inspection point must be on clear mapped ground');
    setStart({name:'Street inspection',district:'Helsinki',x,z,heading});cameraLook=0;setPaused(true);
   };
   if(import.meta.env.DEV)window.openCityDrive.waterMask=WATER_MASK;
   if(import.meta.env.DEV)window.openCityDrive.tileLod=(bands={})=>{Object.assign(TILE_LOD,bands);for(const g of loadedTiles.values())applyTileLod(g,g.userData.level||'near',focus);return {...TILE_LOD};}; // tune LOD bands live
   if(import.meta.env.DEV)window.openCityDrive.travelTo=name=>travelTo(data.landmarks.find(l=>l.name===name)); // tests: the big map's jump to a named place (M, click)
   if(import.meta.env.DEV)window.openCityDrive.teleport=(x,z,heading=0)=>{let best=null,d=Infinity;for(const n of mobility.roads.nodes){const q=(n[0]-x)**2+(n[1]-z)**2;if(q<d){d=q;best=n;}}setStart({name:'Teleport',district:city.name,x:best[0],z:best[1],heading});};
   if(import.meta.env.DEV)window.openCityDrive.inspectCamera=(view)=>{
    if(!view){inspectionCamera=null;setPaused(false);return;} // back to the chase camera
    const {eye,target}=view;
    if(![...eye,...target].every(Number.isFinite)||!insidePlayable(eye[0],eye[2]))throw Error('Invalid reference camera');
    inspectionCamera={eye,target};setPaused(true);
   };
   // Debug: hide/show a named detail group (e.g. 'Route street furniture', 'Granite kerbstones') to measure its render cost.
   if(import.meta.env.DEV)window.openCityDrive.pick=(nx,ny)=>{const rc=new THREE.Raycaster();rc.setFromCamera(new THREE.Vector2(nx,ny),camera);const shown=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;};return rc.intersectObjects(scene.children,true).filter(h=>shown(h.object)&&!h.object.isPoints&&!h.object.isSprite&&!h.object.isLine&&h.object.material?.visible!==false&&!(h.object.material?.transparent&&h.object.material.opacity<.05)).slice(0,5).map(h=>{let n=h.object.name,p=h.object.parent;while(!n&&p){n=p.name;p=p.parent;}const chain=[];for(let q=h.object;q;q=q.parent)chain.push(q.name||q.type);return {name:n,chain:chain.slice(0,4).join('<'),v:h.object.geometry?.attributes?.position?.count,col:h.object.material?.color?.getHexString?.(),pos:h.object.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(1)),type:h.object.type,keys:Object.keys(h.object.userData||{}).join(','),part:h.object.userData?.part?.id||h.object.userData?.partId,id:h.object.userData?.id,role:h.object.userData?.role,mat:h.object.material?.name,inst:h.instanceId,fc:h.face&&h.object.geometry?.attributes?.color?[0,1,2].map(k=>+h.object.geometry.attributes.color.array[h.face.a*3+k].toFixed(3)):null,lvl:h.object.parent?.userData?.level,lod:!!h.object.userData?.lod,d:+h.distance.toFixed(1),p:[+h.point.x.toFixed(1),+h.point.y.toFixed(2),+h.point.z.toFixed(1)]};});}; // debug: what is under a screen point (NDC)
   if(import.meta.env.DEV)window.openCityDrive.ray=(eye,target)=>{const rc=new THREE.Raycaster(new THREE.Vector3(...eye),new THREE.Vector3(...target).sub(new THREE.Vector3(...eye)).normalize());const shown=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;};const ms=[];scene.traverse(o=>{if(o.isMesh&&!o.isLineSegments2&&!o.isInstancedMesh)ms.push(o);});return rc.intersectObjects(ms,false).filter(h=>shown(h.object)).slice(0,6).map(h=>{let n=h.object.name,p=h.object.parent;while(!n&&p){n=p.name;p=p.parent;}const u=h.object.userData||{};return {name:n,id:u.id,role:u.role,shell:u.shell,prov:u.provisional,mat:h.object.material?.name,trans:h.object.material?.transparent,op:h.object.material?.opacity,d:+h.distance.toFixed(2),p:h.point.toArray().map(v=>+v.toFixed(2))};});}; // debug: hits along a ray
   if(import.meta.env.DEV)window.openCityDrive.data=()=>data; // debug: loaded city data
   if(import.meta.env.DEV)window.openCityDrive.groundAt=groundAt;window.openCityDrive.waterAt=waterAt;window.openCityDrive.terrain=()=>({f:terrain(),sea:seaLevel()});window.openCityDrive.wet=(x,z)=>inWaterPolygons(data.water,x,z);window.openCityDrive.surfaceAt=(x,z)=>({road:!!world.roads.at(x,z),pave:!!world.pavement.at(x,z)}); // debug: terrain height for inspection cameras
   if(import.meta.env.DEV)window.openCityDrive.characters=()=>detailPeople; // tests: the authored characters
   if(import.meta.env.DEV){window.openCityDrive.mappedFurniture=mappedFurniture;window.openCityDrive.mappedItems=()=>mapped?.items||[];} // tests: placed furniture and its hittable posts; the furniture list after the load's tidy-ups
   if(import.meta.env.DEV)window.openCityDrive.setDetailVisible=(name,visible)=>{let n=0;scene.traverse(o=>{if(o.name===name){o.visible=!!visible;n++;}});return n;};
 }catch(e){
  const stage=$('load-detail').textContent;
  console.error('Helsinki startup failed:',stage,e);
  window.helsinkiBootError={stage,message:String(e.message||e),stack:e.stack};
  reportGameError(e,'startup');
 }
}
boot();
