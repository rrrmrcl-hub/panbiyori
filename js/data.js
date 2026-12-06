/* =========================================================
   パン日和：アプリ内で使う固定データ
   （キャラクター・メニュー・今日のおすすめ）
   ========================================================= */

/* キャラクター
   img   : 画像ファイル（いただいたイラストから切り抜いたもの）
   round : 丸い枠で表示するキャラ（背景付きの絵から切り抜いたため） */
const CHARACTERS = [
  { id: 'komugi',    name: 'こむぎ先生',       role: 'パン作りの先生',               img: 'img/chara/komugi.png',
    talk: 'いっしょに楽しくパンを作りましょうね。わからないことは、いつでも聞いてくださいね。', main: true },
  { id: 'shokupan',  name: 'しょくぱんくん',   role: '基本のパンとコツを教えてくれる', img: 'img/chara/shokupan.png',
    talk: '基本のこね方や発酵のコツなら、ぼくにまかせて！' },
  { id: 'croissant', name: 'クロワッサンさん', role: 'アレンジやおしゃれなパンが得意', img: 'img/chara/croissant.png',
    talk: 'いつものパンも、ひと工夫でぐっとおしゃれになるのよ。' },
  { id: 'melonpan',  name: 'メロンパンちゃん', role: '季節のパンや世界のパンを紹介',   img: 'img/chara/melonpan.png',
    talk: '季節のパンや、世界のめずらしいパンを紹介するね♪' },
  { id: 'bagel',     name: 'ベーグルくん',     role: 'ベーグル作りを応援（仮）',       img: 'img/chara/bagel.png',
    talk: 'もちもちのベーグル、いっしょに作ってみよう！' },
  { id: 'france',    name: 'フランスぱんさん', role: 'ハード系パンを紹介（仮）',       img: 'img/chara/france.png',
    talk: 'パリッと香ばしいハード系パンの世界へようこそ。' },
  { id: 'campagne',  name: 'カンパーニュさん', role: 'パンの歴史や文化にくわしい（仮）', img: 'img/chara/campagne.png',
    talk: 'パンの歴史や文化のお話なら、本を読んで調べておきましたよ。' },
  { id: 'koneko',    name: 'こねこシェフ',     role: '一緒にパン作りを楽しむ仲間',     img: 'img/chara/koneko.png', round: true,
    talk: 'めん棒を持って準備ばんたん！いっしょに楽しもうにゃ。' },
  { id: 'hiyoko',    name: 'ひよこさん（仮）', role: 'みんなの応援係（仮）',           img: 'img/chara/hiyoko.png', round: true,
    talk: 'がんばるみんなを応援してるよ！' }
];

/* ホームの6つのメニュー
   icon  : img/icons/ にあるアイコン画像の名前（いただいたアイコン集から原寸で切り抜き）
   color : カードの背景色（カラーパレットに合わせたやさしい色） */
const MENUS = [
  { id: 'recipes',   title: 'パンのレシピ',   sub: '作り方を見る',       icon: 'recipe',     color: '#FBE3DF', route: '#recipes' },
  { id: 'world',     title: '世界のパン図鑑', sub: 'めずらしいパン',     icon: 'world',    color: '#E6EFDD', route: '#world' },
  { id: 'suggest',   title: '今日のパン提案', sub: 'こむぎ先生のアイデア', icon: 'idea',     color: '#FBF0D2', route: '#suggest' },
  { id: 'records',   title: 'パン作りの記録', sub: '写真で記録する',     icon: 'camera',   color: '#E3ECF7', route: '#records' },
  { id: 'calendar',  title: 'パンカレンダー', sub: '作った日をふり返る', icon: 'calendar', color: '#EEE5F5', route: '#calendar' },
  { id: 'favorites', title: 'お気に入り',     sub: '保存したパン',       icon: 'heart',    color: '#FCE6EA', route: '#favorites' }
];

/* 今日のおすすめ（日替わり）
   写真は第4段階で、利用許可を確認した実物写真に差し替える予定。
   それまではキャラクターのイラストを「イラスト」と表示して使う。 */
const DAILY_PICKS = [
  { name: 'ふんわり食パン',     chara: 'shokupan',  level: 2,
    text: '毎日の朝ごはんにぴったり。こねて、発酵させて、焼く――パン作りの基本がつまっています。',
    point: '型に入れて焼くので、形がととのいやすく初めてでも安心です。' },
  { name: 'クロワッサン',       chara: 'croissant', level: 3,
    text: 'バターを生地で包み、何度も折りたたんで作るサクサクのパン。',
    point: '時間はかかりますが、層がきれいに出たときのうれしさは格別です。' },
  { name: 'メロンパン',         chara: 'melonpan',  level: 2,
    text: 'パン生地の上にクッキー生地をのせて焼く、日本で生まれた人気のパン。',
    point: 'クッキー生地に格子の模様をつけると、ぐっとそれらしくなります。' },
  { name: 'もちもちベーグル',   chara: 'bagel',     level: 2,
    text: '焼く前にお湯でゆでるのが特徴。むっちりした食感が楽しめます。',
    point: 'バターや卵を使わないので、材料がシンプルです。' },
  { name: 'バゲット',           chara: 'france',    level: 3,
    text: '粉・水・塩・イーストだけで作る、フランスの細長いパン。',
    point: '表面のクープ（切れ目）がきれいに開くと、とても香ばしく焼けます。' },
  { name: 'カンパーニュ',       chara: 'campagne',  level: 3,
    text: '「田舎風のパン」という意味の、素朴で大きな丸いパン。',
    point: '日持ちがよく、薄く切ってサンドイッチにもおすすめです。' }
];

/* 専門用語のかんたん説明（画面の中で「？」から表示） */
const GLOSSARY = {
  'クープ': 'パンの表面に入れる切れ目のこと。焼くときに生地がきれいにふくらみます。',
  '発酵': 'イーストが生地の中でガスを出し、生地がふくらむこと。',
  '成形': '生地を丸めたり伸ばしたりして、パンの形をととのえること。'
};
