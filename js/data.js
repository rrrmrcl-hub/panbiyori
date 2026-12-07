/* =========================================================
   パン日和：アプリ内で使う固定データ
   （キャラクター・メニュー・今日のおすすめ）
   ========================================================= */

/* キャラクター
   tagImg   : 名札付きのイラスト（いただいたキャラ紹介の画像から原寸で切り抜き）
   tagColor : 名札付きのイラストがないキャラの名札の色（アプリで同じ雰囲気に描く）
   img   : 画像ファイル（いただいたイラストから切り抜いたもの）
   round : 丸い枠で表示するキャラ（背景付きの絵から切り抜いたため） */
const CHARACTERS = [
  { id: 'komugi',    name: 'こむぎ先生',       role: 'パン作りの先生',               img: 'img/chara/komugi.png', tagImg: 'img/chara-tag/komugi.png',
    talk: 'いっしょに楽しくパンを作りましょうね。わからないことは、いつでも聞いてくださいね。', main: true },
  { id: 'shokupan',  name: 'しょくぱんくん',   role: '基本のパンとコツを教えてくれる', img: 'img/chara/shokupan.png', tagImg: 'img/chara-tag/shokupan.png',
    talk: '基本のこね方や発酵のコツなら、ぼくにまかせて！' },
  { id: 'croissant', name: 'クロワッサンさん', role: 'アレンジやおしゃれなパンが得意', img: 'img/chara/croissant.png', tagImg: 'img/chara-tag/croissant.png',
    talk: 'いつものパンも、ひと工夫でぐっとおしゃれになるのよ。' },
  { id: 'melonpan',  name: 'メロンパンちゃん', role: '季節のパンや世界のパンを紹介',   img: 'img/chara/melonpan.png', tagImg: 'img/chara-tag/melonpan.png',
    talk: '季節のパンや、世界のめずらしいパンを紹介するね♪' },
  { id: 'bagel',     name: 'ベーグルくん',     role: '家にある材料で作れるパンを探す係', img: 'img/chara/bagel.png', tagImg: 'img/chara-tag/bagel.png',
    talk: '冷蔵庫に何があるかな？ 家にある材料で作れるパン、いっしょに探そう！' },
  { id: 'france',    name: 'フランスぱんさん', role: 'ハード系パンを紹介',       img: 'img/chara/france.png', tagImg: 'img/chara-tag/france.png',
    talk: 'パリッと香ばしいハード系パンの世界へようこそ。' },
  { id: 'campagne',  name: 'カンパーニュさん', role: 'パンの歴史や文化にくわしい', img: 'img/chara/campagne.png', tagImg: 'img/chara-tag/campagne.png',
    talk: 'パンの歴史や文化のお話なら、本を読んで調べておきましたよ。' },
  { id: 'koneko',    name: 'こねこシェフ',     role: '一緒にパン作りを楽しむ仲間',     img: 'img/chara/koneko.png', round: true, tagColor: '#E3E6F5',
    talk: 'めん棒を持って準備ばんたん！いっしょに楽しもうにゃ。' },
  { id: 'meru',      name: 'メルちゃん',       role: '遊び好きでいたずら好きな犬', img: 'img/meru/meru_normal.png', tagColor: '#FCE1C2',
    talk: 'パンのいいにおいがするワン！ いっしょに遊ぼう！' },
  { id: 'hiyoko',    name: 'ひよこさん',       role: 'みんなの応援係',           img: 'img/chara/hiyoko.png', round: true, tagColor: '#FBEFC9',
    talk: 'がんばるみんなを応援してるよ！' }
];

/* ホームの6つのメニュー
   icon  : img/icons/ にあるアイコン画像の名前（いただいたアイコン集から原寸で切り抜き）
   color : カードの背景色（カラーパレットに合わせたやさしい色） */
const MENUS = [
  { id: 'recipes',   title: 'パンのレシピ',   sub: '作り方を見る',       icon: 'recipe',     color: '#FBE3DF', route: '#recipes' },
  { id: 'world',     title: '世界のパン図鑑', sub: 'めずらしいパン',     icon: 'world',    color: '#E6EFDD', route: '#world' },
  { id: 'diet',      title: 'ダイエットパン', sub: 'おから・大豆粉・米粉', icon: 'scale',    color: '#E4F1EA', route: '#diet' },
  { id: 'suggest',   title: '今日のパン提案', sub: 'こむぎ先生のアイデア', icon: 'idea',     color: '#FBF0D2', route: '#suggest' },
  { id: 'records',   title: 'パン作りの記録', sub: '写真で記録する',     icon: 'camera',   color: '#E3ECF7', route: '#records' },
  { id: 'calendar',  title: 'パンカレンダー', sub: '作った日をふり返る', icon: 'calendar', color: '#EEE5F5', route: '#calendar' },
  { id: 'favorites', title: 'お気に入り',     sub: '保存したパン',       icon: 'heart',    color: '#FCE6EA', route: '#favorites' }
];

/* 今日のおすすめ（日替わり）
   photo：data/photo-credits.json の写真（ウィキメディア・コモンズ、撮影者とライセンスを表示）。
   写真が読み込めないときは、キャラクターのイラストを「イラスト」と表示して使う。 */
const DAILY_PICKS = [
  { recipe: 'kakushoku', name: 'ふんわり食パン',     chara: 'shokupan', photo: 'bread-shokupan',  level: 2,
    text: '毎日の朝ごはんにぴったり。こねて、発酵させて、焼く――パン作りの基本がつまっています。',
    point: '型に入れて焼くので、形がととのいやすく初めてでも安心です。' },
  { recipe: 'croissant', name: 'クロワッサン',       chara: 'croissant', photo: 'bread-croissant', level: 3,
    text: 'バターを生地で包み、何度も折りたたんで作るサクサクのパン。',
    point: '時間はかかりますが、層がきれいに出たときのうれしさは格別です。' },
  { recipe: 'melonpan', name: 'メロンパン',         chara: 'melonpan', photo: 'bread-melonpan',  level: 2,
    text: 'パン生地の上にクッキー生地をのせて焼く、日本で生まれたといわれる、人気の菓子パン。',
    point: 'クッキー生地に格子の模様をつけると、ぐっとそれらしくなります。' },
  { recipe: 'sesamebagel', name: 'もちもちベーグル',   chara: 'bagel', photo: 'bread-bagel', level: 2,
    text: '焼く前にお湯でゆでるのが特徴。むっちりした食感が楽しめます。',
    point: 'バターや卵を使わないので、材料がシンプルです。' },
  { recipe: 'baguette', name: 'バゲット',           chara: 'france', photo: 'bread-baguette', level: 3,
    text: '粉・水・塩・イーストだけで作る、フランスの細長いパン。',
    point: '表面のクープ（切れ目）がきれいに開くと、とても香ばしく焼けます。' },
  { recipe: 'campagne', name: 'カンパーニュ',       chara: 'campagne', photo: 'history',  level: 3,
    text: '「田舎風のパン」という意味の、素朴で大きな丸いパン。',
    point: '大きく焼いた素朴なパン。薄く切ってサンドイッチにもおすすめです。' }
];

/* 専門用語のかんたん説明（画面の中で「？」から表示） */
const GLOSSARY = {
  'クープ': 'パンの表面に入れる切れ目のこと。焼くときに生地がきれいにふくらみます。',
  '発酵': 'イーストが生地の中でガスを出し、生地がふくらむこと。',
  '成形': '生地を丸めたり伸ばしたりして、パンの形をととのえること。'
};

/* こむぎ先生のパン読みもの：記事の種類ごとの表示
   intro : 一覧に出すこむぎ先生の紹介（記事の要約ではなく、種類ごとの決まった紹介文）
   tip   : 記事とは別の、パン作りのワンポイント */
const COLUMN_CATEGORIES = {
  history:   { name: 'パンの歴史',     icon: 'campagne',   intro: 'パンの歴史のお話です。昔の人がどんなふうにパンを作っていたか、想像しながら読んでみてくださいね。',
               tip: 'むかしのパンは、空気中の酵母で自然に発酵させていました。自家製酵母のパン作りは、その方法に近いんですよ。' },
  world:     { name: '世界のパン文化', icon: 'world',      intro: '世界のパン文化のお話です。国によって、パンの食べ方や意味がいろいろ違うんですよ。',
               tip: '外国のパンのレシピは、粉の種類が日本と違うことがあります。強力粉で作るときは、水の量を少し調整してみましょう。' },
  tech:      { name: '製パン技術',     icon: 'rollingpin', intro: 'パン作りの技術のお話です。プロの工夫には、家で作るときのヒントがたくさんありますよ。',
               tip: 'こね上がりは、生地を薄くのばして向こうが透けて見えれば合格の目安です（「グルテン膜」と呼びます）。' },
  yeast:     { name: '発酵や酵母',     icon: 'bowl',       intro: '発酵や酵母のお話です。生地がふくらむしくみを知ると、パン作りがもっと楽しくなりますよ。',
               tip: '発酵の目安は時間より「大きさ」。生地がもとの約2倍にふくらんだら、一次発酵の終わりの目安です。' },
  material:  { name: '小麦粉や材料',   icon: 'flour',      intro: '小麦粉や材料のお話です。材料を知ると、パンの味や食感を自分で調整できるようになりますよ。',
               tip: '強力粉はたんぱく質が多く、ふんわり大きくふくらむパンに向いています。粉の袋の表示を見比べてみましょう。' },
  interview: { name: 'パン職人のお話', icon: 'talk',       intro: 'パン職人さんのお話です。毎日パンと向き合う人の言葉には、たくさんの気づきがありますよ。',
               tip: '同じレシピでも、季節で生地の温度は変わります。プロは毎日、水の温度を調整しているんですよ。' },
  rare:      { name: '珍しいパン',     icon: 'pretzel',    intro: 'ちょっと珍しいパンのお話です。次に作るパンのアイデアが見つかるかもしれませんね。',
               tip: '初めてのパンは、まず少ない量で試してみると、失敗しても気軽にやり直せますよ。' },
  season:    { name: '季節のパン',     icon: 'cinnamon',   intro: '季節のパンのお話です。その時期だけのパンを作ると、季節を感じられて楽しいですよ。',
               tip: '寒い季節は発酵がゆっくり進みます。オーブンの発酵機能や、ぬるま湯を張った容器を使うと安心です。' },
  other:     { name: 'パンの読みもの', icon: 'recipe',     intro: 'パンにまつわる読みものです。ほっとひと息つきながら読んでみてくださいね。',
               tip: 'パンは焼き上がったら網にのせて冷ましましょう。底が湿らず、おいしさが長持ちします。' }
};

/* メルちゃん（公式サブキャラクター）のポーズ
   画像は img/meru/ にあり、いただいたポーズ集から1つずつ透過PNGで切り抜いたもの */
const MERU_POSES = {
  normal: 'おすわり', run: '走る', bread: 'クロワッサンを抱える', lie: '寝そべる', sleep: 'お昼寝',
  basket: 'パンを見つけて喜ぶ', play: 'ボール遊び', happy: '食パンを持って喜ぶ', tail: 'しっぽを振る',
  chef: 'コック帽', mix: 'ボウルでいたずら', peek: '袋からひょこっと覗く',
  sit: 'にっこりおすわり', run2: '元気に走る', jump: 'ぴょんとジャンプ', croissant: 'クロワッサンと寝そべる',
  peekside: '壁からひょこっと覗く', sleep2: 'すやすや', lie2: 'ぺたんと寝そべる', toast: '食パンをだっこ',
  wink: 'ウインク', surprise: 'びっくり'
};
const MERU_SAYS = [
  'パンのいいにおいがするワン！', 'いっしょに遊ぼうよ！', 'つまみ食いは…ちょっとだけ！',
  'こむぎ先生には内緒だよ', 'しっぽがとまらないワン！', 'メロンパン、どこかな？'
];

/* 世界のパンのことば（ホームのこむぎ先生の吹き出しに日替わりで表示）
   言葉と意味は、各国のことわざ辞典・語学資料で確かめたもの */
const BREAD_SAYINGS = [
  { country: 'ロシア',   orig: 'Хлеб всему голова', ja: 'パンはすべての頭', mean: 'パンは何よりも大切なもの。ロシアやウクライナでは、パンを残さず大切にするよう子どもに教えるときにも使われます。' },
  { country: 'フランス', orig: 'Long comme un jour sans pain', ja: 'パンのない日のように長い', mean: 'パンが大切な食べものだった時代に生まれた表現と考えられています。パンのない日は、空腹でとても長く感じられたことを表しています。' },
  { country: 'フランス', orig: 'Avoir du pain sur la planche', ja: '板の上にパンがある', mean: '昔は、パンが板の上にたくさんあって、食べものに困らないという意味だったといわれます。今では、やることがたくさんあるという意味で使われます。' },
  { country: 'フランス', orig: 'Se vendre comme des petits pains', ja: '小さなパンのように売れる', mean: '飛ぶように売れること。焼きたての小さなパンが次々に売れていく様子から。' },
  { country: 'フランス', orig: 'Ça ne mange pas de pain', ja: 'それはパンを食べない', mean: '昔から使われている表現です。何かをしてもお金や手間があまりかからず、損にならないことを表します。' },
  { country: 'スペイン', orig: 'Con pan y vino se anda el camino', ja: 'パンとワインがあれば、道は歩ける', mean: '基本の食べものがあれば、長い道のり（人生）もなんとかなる、という意味です。' },
  { country: 'スペイン', orig: 'Al pan, pan, y al vino, vino', ja: 'パンはパン、ワインはワインと言う', mean: '遠回しにせず、はっきり正直に言うこと。' },
  { country: 'スペイン', orig: 'Donde hay hambre, no hay pan duro', ja: 'おなかがすいていれば、かたいパンはない', mean: '本当に困っているときは、なんでもありがたく感じるということ。' },
  { country: 'スペイン', orig: 'Contigo, pan y cebolla', ja: 'あなたとなら、パンと玉ねぎだけでいい', mean: '大切な人といっしょなら、ぜいたくはいらないという意味です。' },
  { country: 'スペイン', orig: 'A falta de pan, buenas son tortas', ja: 'パンがなければ、トルタ（平たいパン）でじゅうぶん', mean: 'ほしいものがなくても、代わりのもので満足しようということ。' },
  { country: 'スペイン', orig: 'Hacer buenas migas', ja: 'おいしいパンくず料理を作る', mean: '「ミガス」というパンを使った料理にちなむといわれます。いっしょに料理や食事を楽しむことから、人と仲よくなるという意味になったと考えられています。' },
  { country: 'イタリア', orig: 'Buono come il pane', ja: 'パンのようにいい', mean: 'とても心の優しい人のこと。毎日のパンのように、温かくて欠かせない人をほめる言葉です。' },
  { country: 'イギリス', orig: 'Half a loaf is better than no bread', ja: '半分のパンでも、ないよりはまし', mean: '少しでも手に入れば、何もないよりずっといいということ。' },
  { country: 'アメリカ', orig: 'The best thing since sliced bread', ja: 'スライスしたパン以来の大発明', mean: '1928年にアメリカでスライスパンが登場し、便利なものとして広まりました。そのことから、新しくてとてもすばらしいものをほめる表現として使われるようになったといわれます。' },
  { country: '聖書',     orig: 'Man shall not live by bread alone', ja: '人はパンのみにて生くるにあらず', mean: '人は食べものだけでなく、心の糧も必要だということ（マタイによる福音書 4章4節）。' },
  { country: 'イタリア', orig: 'Le chiacchiere non fanno farina', ja: 'おしゃべりでは粉はできない', mean: '口で言うだけでは何も生まれない、手を動かしてこそということ。イタリアで使われることわざで、詩人ジュスティの作品にも似た表現が見られます。' },
  { country: 'フランス', orig: 'Bon comme le bon pain', ja: 'おいしいパンのようにいい', mean: 'とても優しくて穏やかな人のこと。フランスの辞典（アカデミー・フランセーズ）にも載っている言い方です。' },
  { country: 'イギリス', orig: 'Be not a baker if your head be of butter', ja: '頭がバターでできているなら、パン屋になるな', mean: '自分に向いた仕事を選ぼうということ（熱いかまどの前ではバターはとけてしまうから）。1651年のハーバートの格言集に、スペインの言葉として載っています。' },
  { country: '聖書',     orig: 'A little leaven leaveneth the whole lump', lang: 'en', ja: 'わずかなパン種が、生地全体をふくらませる', mean: '小さなものでも、全体に広がる大きな力があるということ（ガラテヤの信徒への手紙 5章9節）。' },
  { country: '聖書',     orig: 'The kingdom of heaven is like unto leaven…', lang: 'en', ja: '天の国はパン種のようなもの', mean: '女の人が粉にパン種を混ぜると、やがて生地全体がふくらむ。小さな始まりが、大きく育っていくたとえです（マタイによる福音書 13章33節）。' }
];
