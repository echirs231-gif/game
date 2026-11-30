// Короткая грамматика: объяснение, примеры, мини-тест.
// quiz: [вопрос с пропуском ___, варианты, правильный индекс, подсказка]

export const GRAMMAR = [
  {
    id: 'g-genero', es: 'El y la', ru: 'Род: el и la',
    text: [
      'У каждого существительного есть род. Перед словами мужского рода ставится **el**, женского — **la**.',
      'Слова на **-o** обычно мужского рода, на **-a** — женского.',
      'Есть исключения, их проще запомнить: **el día**, **el problema**, **el mapa**, **la mano**, **la foto**.',
    ],
    examples: [['el libro', 'книга'], ['la casa', 'дом'], ['el día', 'день'], ['la mano', 'рука']],
    quiz: [
      ['___ perro', ['el', 'la'], 0],
      ['___ playa', ['el', 'la'], 1],
      ['___ día', ['el', 'la'], 0, 'Исключение: día — мужского рода'],
      ['___ mano', ['el', 'la'], 1, 'Исключение: mano — женского рода'],
      ['___ problema', ['el', 'la'], 0, 'Исключение: слова на -ma часто мужского рода'],
    ],
  },
  {
    id: 'g-plural', es: 'El plural', ru: 'Множественное число',
    text: [
      'Если слово кончается на гласную, добавь **-s**: casa → casas.',
      'Если на согласную — **-es**: ciudad → ciudades.',
      'Буква **z** меняется на **c**: lápiz → lápices.',
      'Артикли тоже меняются: **el → los**, **la → las**.',
    ],
    examples: [['los libros', 'книги'], ['las ciudades', 'города'], ['los lápices', 'карандаши']],
    quiz: [
      ['la flor → las ___', ['flors', 'flores', 'flor'], 1],
      ['el amigo → ___ amigos', ['los', 'las', 'el'], 0],
      ['la luz → las ___', ['luzes', 'luces', 'luzs'], 1, 'z → c'],
      ['el café → los ___', ['cafés', 'cafeses', 'café'], 0],
    ],
  },
  {
    id: 'g-ser-estar', es: 'Ser y estar', ru: 'Ser и estar: «быть»',
    text: [
      'В испанском два глагола «быть».',
      '**Ser** — что-то постоянное: кто ты, откуда, профессия, характер.',
      '**Estar** — где находится и как себя чувствует сейчас.',
      'Ser: soy, eres, es, somos, son. Estar: estoy, estás, está, estamos, están.',
    ],
    examples: [
      ['Soy de Rusia.', 'Я из России.'],
      ['Ella es profesora.', 'Она учительница.'],
      ['Estoy cansado.', 'Я устал.'],
      ['El baño está allí.', 'Туалет там.'],
    ],
    quiz: [
      ['Yo ___ de Rusia.', ['soy', 'estoy'], 0, 'Откуда ты — ser'],
      ['El hotel ___ cerca.', ['es', 'está'], 1, 'Где находится — estar'],
      ['Ella ___ muy simpática.', ['es', 'está'], 0, 'Характер — ser'],
      ['Hoy ___ muy cansado.', ['soy', 'estoy'], 1, 'Состояние сейчас — estar'],
      ['Nosotros ___ amigos.', ['somos', 'estamos'], 0],
    ],
  },
  {
    id: 'g-presente', es: 'El presente', ru: 'Настоящее время',
    text: [
      'Глаголы делятся на три группы: на **-ar**, **-er** и **-ir**. Окончание меняется по лицам.',
      '**hablar**: hablo, hablas, habla, hablamos, hablan.',
      '**comer**: como, comes, come, comemos, comen.',
      '**vivir**: vivo, vives, vive, vivimos, viven.',
      'Местоимение часто не говорят: «Hablo español» — уже понятно, что «я».',
    ],
    examples: [['Hablo un poco de español.', 'Я немного говорю по-испански.'], ['¿Dónde vives?', 'Где ты живёшь?'], ['Comemos a las dos.', 'Мы обедаем в два.']],
    quiz: [
      ['Yo ___ español.', ['hablo', 'hablas', 'habla'], 0],
      ['Tú ___ mucho.', ['como', 'comes', 'come'], 1],
      ['Ella ___ en Caracas.', ['vivo', 'vives', 'vive'], 2],
      ['Nosotros ___ en un hotel.', ['trabajamos', 'trabajan', 'trabajo'], 0],
      ['Ustedes ___ café.', ['toman', 'tomas', 'tomamos'], 0],
    ],
  },
  {
    id: 'g-irregulares', es: 'Verbos irregulares', ru: 'Неправильные глаголы',
    text: [
      'Самые нужные глаголы спрягаются не по правилам. Их стоит просто выучить.',
      '**tener** (иметь): tengo, tienes, tiene, tenemos, tienen.',
      '**ir** (идти): voy, vas, va, vamos, van.',
      '**querer** (хотеть): quiero, quieres, quiere, queremos, quieren.',
      '**poder** (мочь): puedo, puedes, puede, podemos, pueden.',
    ],
    examples: [['Tengo hambre.', 'Я голоден.'], ['Voy a la playa.', 'Я иду на пляж.'], ['¿Puedo pagar con tarjeta?', 'Можно заплатить картой?']],
    quiz: [
      ['Yo ___ dos hermanos.', ['tengo', 'tiene', 'teno'], 0],
      ['¿Adónde ___ tú?', ['vas', 'voy', 'va'], 0],
      ['Yo ___ un café.', ['quero', 'quiero', 'quiere'], 1],
      ['¿___ ayudarte?', ['Podo', 'Puedo', 'Puede'], 1],
    ],
  },
  {
    id: 'g-negacion', es: 'No y preguntas', ru: 'Отрицание и вопросы',
    text: [
      'Чтобы сказать «не», поставь **no** перед глаголом: No hablo inglés.',
      'Вопрос — это та же фраза, но с вопросительной интонацией. На письме — знаки **¿** в начале и **?** в конце.',
      'Вопросительные слова пишутся с ударением: qué, quién, dónde, cuándo, cómo, cuánto.',
    ],
    examples: [['No entiendo.', 'Я не понимаю.'], ['¿Hablas español?', 'Ты говоришь по-испански?'], ['¿Dónde está el baño?', 'Где туалет?']],
    quiz: [
      ['Я не понимаю: ___ entiendo.', ['No', 'Nada', 'Ni'], 0],
      ['Где? — ¿___?', ['Dónde', 'Cuándo', 'Cómo'], 0],
      ['Когда? — ¿___?', ['Qué', 'Cuándo', 'Quién'], 1],
      ['Сколько стоит? — ¿___ cuesta?', ['Cuánto', 'Cómo', 'Cuál'], 0],
    ],
  },
  {
    id: 'g-gustar', es: 'Me gusta', ru: 'Нравится: gustar',
    text: [
      'По-испански говорят не «я люблю», а «мне нравится»: **me gusta**.',
      'Если нравится много чего-то — **me gustan**: Me gustan los perros.',
      'Кому: **me** (мне), **te** (тебе), **le** (ему, ей, вам), **nos** (нам), **les** (им).',
      'Me encanta — «очень нравится, обожаю», работает так же.',
    ],
    examples: [['Me gusta el café.', 'Мне нравится кофе.'], ['Me gustan las playas.', 'Мне нравятся пляжи.'], ['¿Te gusta bailar?', 'Тебе нравится танцевать?']],
    quiz: [
      ['Me ___ la música.', ['gusta', 'gustan'], 0],
      ['Me ___ los gatos.', ['gusta', 'gustan'], 1, 'Gatos — много, значит gustan'],
      ['¿___ gusta el mar? (тебе)', ['Me', 'Te', 'Le'], 1],
      ['Nos ___ viajar.', ['gusta', 'gustan'], 0, 'После gusta может идти глагол: gusta + viajar'],
    ],
  },
  {
    id: 'g-futuro', es: 'Voy a…', ru: 'Будущее: ir a + глагол',
    text: [
      'Самый простой способ сказать о будущем: **ir a** + глагол.',
      'Voy a comer — я буду есть (собираюсь поесть).',
      'Vamos a la playa — пойдём на пляж. Vamos a ver — посмотрим.',
    ],
    examples: [['Voy a viajar a Venezuela.', 'Я поеду в Венесуэлу.'], ['¿Qué vas a hacer mañana?', 'Что ты будешь делать завтра?'], ['Vamos a bailar.', 'Давай потанцуем.']],
    quiz: [
      ['Yo voy ___ comer.', ['a', 'de', 'en'], 0],
      ['¿Qué ___ a hacer tú?', ['voy', 'vas', 'va'], 1],
      ['Nosotros ___ a viajar.', ['vamos', 'van', 'voy'], 0],
    ],
  },
  {
    id: 'g-hay', es: 'Hay', ru: 'Есть, имеется: hay',
    text: [
      '**Hay** значит «есть, имеется» — о том, что где-то находится.',
      '¿Hay wifi? — Есть вай-фай? Hay un banco cerca — Рядом есть банк.',
      'Hay не меняется: hay un perro, hay dos perros.',
      'Не путай: «где находится конкретная вещь» — está: ¿Dónde está el banco?',
    ],
    examples: [['¿Hay una farmacia cerca?', 'Рядом есть аптека?'], ['No hay problema.', 'Нет проблем.'], ['Hay mucha gente.', 'Много людей.']],
    quiz: [
      ['¿___ agua?', ['Hay', 'Está', 'Es'], 0],
      ['¿Dónde ___ el hotel?', ['hay', 'está', 'es'], 1, 'Где находится конкретное — está'],
      ['___ tres museos aquí.', ['Hay', 'Están', 'Son'], 0],
    ],
  },
  {
    id: 'g-usted', es: 'Tú y usted', ru: 'На «ты» и на «вы»',
    text: [
      '**Tú** — с друзьями и ровесниками. **Usted** — вежливо, с незнакомыми взрослыми, в магазине, в отеле.',
      'С usted глагол стоит как для «он/она»: ¿Cómo está usted? ¿Habla inglés?',
      'Для нескольких людей в Латинской Америке всегда **ustedes**. В Испании друзьям говорят vosotros.',
    ],
    examples: [['¿Cómo estás?', 'Как ты?'], ['¿Cómo está usted?', 'Как вы?'], ['¿Ustedes hablan inglés?', 'Вы говорите по-английски?']],
    quiz: [
      ['Другу: ¿Cómo ___?', ['estás', 'está'], 0],
      ['Портье: ¿___ usted inglés?', ['Hablas', 'Habla'], 1],
      ['Группе людей: ¿___ quieren café?', ['Ustedes', 'Tú', 'Usted'], 0],
    ],
  },
];
