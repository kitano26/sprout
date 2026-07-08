/**
 * Word lists for Capybara Catch, taken from the original Scratch project
 * (https://scratch.mit.edu/projects/1220191904). en[i] is the English word
 * for the Japanese prompt jp[i].
 */
export const WORD_LISTS = {
    fruits_veggies: {
        en: ["apple", "banana", "bean", "broccoli", "cabbage", "carrot", "cherry", "corn", "cucumber", "eggplant", "grapes", "green pepper", "kiwi fruit", "lemon", "lettuce", "melon", "mushroom", "nut", "onion", "orange", "peach", "pineapple", "potato", "spinach", "strawberry", "tomato", "watermelon"],
        jp: ["りんご", "バナナ", "豆", "ブロッコリー", "キャベツ", "ニンジン", "チェリー", "トウモロコシ", "キュウリ", "ナス", "ブドウ", "ピーマン", "キウイフルーツ", "レモン", "レタス", "メロン", "キノコ", "ナッツ", "タマネギ", "オレンジ", "モモ", "パイナップル", "ジャガイモ", "ホウレンソウ", "イチゴ", "トマト", "スイカ"],
    },
    countries: {
        en: ["the U.K.", "Norway", "Sweden", "Finland", "France", "Switzerland", "Italy", "Turkey", "Germany", "Spain", "Morocco", "Ghana", "Kenya", "Egypt", "Iran", "India", "Nepal", "China", "Mongolia", "Russia", "the Philippines", "Indonesia", "Vietnam", "Singapore", "Korea", "Japan", "Australia", "New Zealand", "Canada", "America", "Mexico", "Guatemala", "Peru", "Chile", "Brazil", "Argentina"],
        jp: ["イギリス", "ノルウェー", "スウェーデン", "フィンランド", "フランス", "スイス", "イタリア", "トルコ", "ドイツ", "スペイン", "モロッコ", "ガーナ", "ケニヤ", "エジプト", "イラン", "インド", "ネパール", "中国", "モンゴル", "ロシア", "フィリピン", "インドネシア", "ベトナム", "シンガポール", "韓国", "日本", "オーストラリア", "ニュージーランド", "カナダ", "アメリカ", "メキシコ", "グアテマラ", "ペルー", "チリ", "ブラジル", "アルゼンチン"],
    },
    sports: {
        en: ["baseball", "basketball", "volleyball", "dodgeball", "rugby", "soccer", "tennis", "table tennis", "badminton", "cricket", "gymnastics", "track and field", "judo", "kendo", "sumo", "swimming", "skateboarding", "skiing"],
        jp: ["野球", "バスケットボール", "バレーボール", "ドッジボール", "ラグビー", "サッカー", "テニス", "卓球", "バドミントン", "クリケット", "体操", "陸上競技", "柔道", "剣道", "相撲", "泳ぐ", "スケートボード", "スキー"],
    },
    animals: {
        en: ["bear", "elephant", "tiger", "lion", "horse", "zebra", "camel", "giraffe", "gorilla", "monkey", "orangutan", "panda", "koala", "dog", "cat", "fox", "rabbit", "mouse", "crocodile", "snake", "frog", "bird", "whale", "dolphin", "penguin", "sea turtle", "fish", "shark", "crab", "jellyfish"],
        jp: ["クマ", "ゾウ", "トラ", "ライオン", "ウマ", "シマウマ", "ラクダ", "キリン", "ゴリラ", "サル", "オランウータン", "パンダ", "コアラ", "イヌ", "ネコ", "キツネ", "ウサギ", "ネズミ", "ワニ", "ヘビ", "カエル", "鳥", "クジラ", "イルカ", "ペンギン", "ウミガメ", "魚", "サメ", "カニ", "クラゲ"],
    },
    colors: {
        en: ["white", "red", "orange", "yellow", "green", "blue", "black", "brown", "purple", "pink", "light blue", "yellow green", "gold", "silver"],
        jp: ["白", "赤", "だいだい", "黄", "緑", "青", "黒", "茶", "むらさき", "もも色", "水色", "黄緑", "金色", "銀色"],
    },
    numbers: {
        en: ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three", "twenty-four", "twenty-five", "twenty-six", "twenty-seven", "twenty-eight", "twenty-nine", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "one hundred", "zero"],
        jp: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "40", "50", "60", "70", "80", "90", "100", "0"],
    },
    halloween: {
        en: ["skeleton", "mummy", "Frankenstein", "zombie", "vampire", "werewolf", "ghost", "witch", "bat", "spider", "pumpkin", "creeper", "scary", "costume", "scarecrow", "demon", "black cat", "vampire", "candy", "haunted house", "monster", "magic", "spell", "full moon"],
        jp: ["ガイコツ", "ミイラ", "フランケンシュタイン", "ゾンビ", "バンパイア", "オオカミおとこ", "おばけ", "まじょ", "コウモリ", "クモ", "かぼちゃ", "クリーパー", "こわい", "かそう", "カカシ", "おに", "くろねこ", "バンパイア", "キャンディー", "おばけやしき", "モンスター", "まほう", "じゅもん", "まん月"],
    },
    christmas: {
        en: ["Christmas", "present", "reindeer", "candy cane", "gingerbread", "elf", "sleigh", "bell", "wreath", "stocking", "Christmas tree", "hot cocoa", "snowman", "mistletoe", "December", "ornament", "Grinch", "Santa Claus", "North Pole", "star", "snowflake"],
        jp: ["クリスマス", "プレゼント", "トナカイ", "キャンディーケーン", "ジンジャーブレッド", "エルフ", "そり", "ベル", "リース", "ストッキング", "クリスマスツリー", "ホットココア", "雪だるま", "ヤドリギ", "１２月", "オーナメント", "グリンチ", "サンタクロース", "ほっきょく", "ほし", "雪のけっしょう"],
    },
}
