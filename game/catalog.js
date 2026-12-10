// The official Korean menu is grouped by sale item. Fixed recipe keys keep saved tickets stable.
(() => {
  const labels = {"cornEgg":"콘달걀","bacon":"베이컨","hashbrown":"해시브라운","jambon":"잠봉","cabbage":"양배추","scramble":"스크램블","pickles":"피클","shrimp":"새우패티","chicken":"치킨패티","beef":"그릴패티","chili":"칠리소스","cornSauce":"콘베이컨소스","sweetChili":"양념소스","soy":"허니소이","french":"프렌치소스","deep":"딥치즈소스","pizza":"피자소스","white":"화이트치즈","scallion":"대파마요","bbq":"바비큐소스","sweetMayo":"스윗마요","sugar":"슈가","radish":"무쌈","almond":"아몬드","corn":"콘"};
  const artwork = {
    cornEgg:'scramble', chili:'sauce', cornSauce:'sauce', sweetChili:'sauce', soy:'sauce',
    french:'sauce', deep:'sauce', pizza:'sauce', white:'sauce', scallion:'sauce',
    bbq:'sauce', sweetMayo:'sauce', sugar:'seasoning', almond:'almond', corn:'corn', radish:'pickles'
  };
  const groups = ['토스트','세트·팩','사이드','음료','소스·잼'];
  const toasts = [
    ['잠봉 스페셜 베이글','bagel','jambon cheese cabbage white',15,28],
    ['잠봉 치즈 베이글','bagel','cornEgg jambon cheese',15,28],
    ['프렌치 브리오슈 베이컨감자','brioche','bacon hashbrown cheese french',17,30],
    ['프렌치 브리오슈 딥더블감자','brioche','hashbrown pickles pizza deep',17,30],
    ['프렌치 브리오슈 스크램블','brioche','scramble ham deep',16,29],
    ['프렌치 브리오슈 스페셜','brioche','cornEgg bacon cabbage cornSauce',16,29],
    ['리얼 칠리 새우','golden','shrimp cabbage pickles chili',14,26],
    ['새우 스페셜','golden','shrimp cabbage cornEgg cornSauce',14,26],
    ['리얼 양념치킨','golden','chicken cabbage sweetChili',11,25],
    ['소이 크런치 치킨','golden','chicken cabbage almond soy',11,26],
    ['계란후라이 햄치즈','golden','egg cornEgg ham cheese',8,21],
    ['계란후라이 스페셜','golden','egg hashbrown cabbage scallion',8,21],
    ['프렌치 햄치즈','golden','cornEgg ham cheese sugar',1,7],
    ['감자 스페셜','golden','hashbrown bacon cabbage sweetMayo',4,12],
    ['베이컨 포테이토 피자','golden','hashbrown bacon cheese pizza',9,23],
    ['그릴드 불갈비','golden','beef cabbage pickles bbq',10,24],
    ['스크램블 햄치즈','golden','scramble corn ham cheese',2,18],
    ['스크램블 베이컨','golden','scramble corn bacon cheese',3,20],
    ['딥치즈 베이컨 포테이토','golden','hashbrown bacon cheese deep',13,27],
    ['딥치즈 베이컨','golden','cornEgg bacon cheese deep',13,27],
    ['햄치즈 포테이토','golden','cornEgg hashbrown ham cheese',4,19],
    ['베이컨 베스트','golden','cornEgg bacon radish cabbage',3,10],
    ['햄 스페셜 토스트','golden','cornEgg ham cabbage cheese',2,9],
    ['햄치즈 토스트','golden','cornEgg ham cheese',1,7]
  ].map(([name,base,ingredients,level,setLevel],index) => ({name,base,level,setLevel,picture:'toast-'+String(index+1).padStart(2,'0'),items:ingredients.split(' '),group:0}));
  const sets = toasts.map(toast => ({...toast,level:toast.setLevel,setOf:toast.name,name:toast.name+' 세트',group:1,side:true,drinkName:'콜라'}));
  const pack = {name:'추억의 야채토스트팩',base:'golden',picture:'toast-veggie',items:['cornEgg','cabbage'],group:1,level:22,double:true,drinkName:'아메리카노'};
  const packaged = [
    ['양송이 크림 컵스프','soup',21],['코울슬로','slaw',6],['칠리 포테이토 팝','chiliTots',18],
    ['포테이토 팝(시즈닝)','seasonedTots',20],['치즈 팝','cheeseTots',18],['어니언 포테이토 팝','onionTots',20],['포테이토 팝','tots',6],
    ['디카페인 아메리카노','decaf',24],['아메리카노','coffee',12],['콜라','soda',5],['제로 콜라','zeroCola',23],
    ['사이다','cider',5],['제로 사이다','zeroCider',23],['아이스티','icedTea',12],
    ['이삭토스트 소스','sauce',19],['키위잼','kiwiJam',19],['복숭아잼','peachJam',25],['사과잼','appleJam',25]
  ].map(([name,key,level],index) => {
    labels[key]=name;
    return {name,level,base:key,items:[key],group:index<7?2:index<14?3:4,portion:true};
  });
  Object.assign(artwork,{chiliTots:'tots',seasonedTots:'tots',cheeseTots:'tots',onionTots:'tots',
    decaf:'coffee',zeroCola:'soda',cider:'clearSoda',zeroCider:'clearSoda',icedTea:'juice',
    kiwiJam:'kiwiJar',peachJam:'peachJar',appleJam:'jam'});
  window.ToastCatalog = {entries:[...toasts,...sets,pack,...packaged],groups,labels,artwork};
})();
