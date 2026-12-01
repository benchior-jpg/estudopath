import type { GeneratedCourse } from "./schemas";

/** Trilha fixa usada sem API key, sempre pelo botão explícito "Carregar Trilha Demo". */
export const demoCourse: GeneratedCourse = {
  title: "Fundamentos de Lógica e Argumentação",
  description:
    "Aprenda a reconhecer argumentos, avaliar se são válidos e identificar as falácias mais comuns do dia a dia.",
  units: [
    {
      title: "O que é um argumento",
      description: "Premissas, conclusões e como separar argumentos de simples opiniões.",
      lessons: [
        {
          title: "Premissas e conclusão",
          summary:
            "Um argumento é um conjunto de frases em que algumas (as premissas) oferecem razões para aceitar outra (a conclusão). Palavras como \"portanto\" e \"porque\" ajudam a encontrar cada parte.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "Em um argumento, como se chamam as frases que oferecem razões para aceitar outra?",
              options: ["Conclusões", "Premissas", "Hipóteses nulas", "Definições"],
              correctIndex: 1,
              explanation: "Premissas são as razões; a conclusão é a frase que elas pretendem sustentar.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "Todo argumento precisa ter pelo menos uma premissa e uma conclusão.",
              correctAnswer: true,
              explanation: "Sem razões (premissas) ou sem algo a provar (conclusão), não há argumento, só afirmações soltas.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete com o indicador de conclusão.",
              sentenceWithBlank: "Choveu a noite toda; ___, a rua está molhada.",
              options: ["portanto", "porque", "embora", "se"],
              correctAnswer: "portanto",
              explanation: "\"Portanto\" introduz a conclusão. \"Porque\" introduz uma premissa (uma razão).",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Ligue cada expressão ao que ela costuma indicar.",
              pairs: [
                { left: "Logo", right: "Conclusão" },
                { left: "Pois", right: "Premissa" },
                { left: "Consequentemente", right: "Conclusão" },
                { left: "Dado que", right: "Premissa" },
              ],
              explanation: "Indicadores de conclusão anunciam o que se quer provar; indicadores de premissa anunciam as razões.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Ordene os passos para analisar um argumento.",
              itemsInCorrectOrder: [
                "Identificar a conclusão",
                "Listar as premissas",
                "Verificar se as premissas são verdadeiras",
                "Avaliar se a conclusão decorre das premissas",
              ],
              explanation: "Primeiro descobrimos o que se quer provar, depois as razões, e só então avaliamos verdade e ligação lógica.",
              sourceReference: null,
            },
          ],
        },
        {
          title: "Argumento ou opinião?",
          summary:
            "Uma opinião apenas afirma algo, enquanto um argumento tenta justificar o que afirma. Saber a diferença evita confundir convicção com prova.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "Qual das frases abaixo é um argumento?",
              options: [
                "Sorvete de chocolate é o melhor.",
                "Feche a janela, por favor.",
                "Todo metal conduz eletricidade e o cobre é um metal, logo o cobre conduz eletricidade.",
                "Que dia bonito!",
              ],
              correctIndex: 2,
              explanation: "Só a terceira frase apresenta premissas que justificam uma conclusão. As outras são opinião, pedido e exclamação.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "Uma pergunta como \"Você vem amanhã?\" pode ser a conclusão de um argumento.",
              correctAnswer: false,
              explanation: "Premissas e conclusões são afirmações que podem ser verdadeiras ou falsas; perguntas não são.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete a definição.",
              sentenceWithBlank: "Uma proposição é uma frase que pode ser verdadeira ou ___.",
              options: ["falsa", "curta", "longa", "educada"],
              correctAnswer: "falsa",
              explanation: "Proposições têm valor de verdade: são verdadeiras ou falsas.",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Classifique cada frase.",
              pairs: [
                { left: "\"Saia daqui!\"", right: "Ordem" },
                { left: "\"Que horas são?\"", right: "Pergunta" },
                { left: "\"Água ferve a 100 °C ao nível do mar\"", right: "Proposição" },
              ],
              explanation: "Só a proposição pode ser verdadeira ou falsa; ordens e perguntas não têm valor de verdade.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Ordene para transformar uma opinião em argumento.",
              itemsInCorrectOrder: [
                "Declarar a tese",
                "Apresentar razões que a sustentam",
                "Mostrar por que as razões levam à tese",
              ],
              explanation: "Uma opinião vira argumento quando recebe razões e uma ligação clara entre razões e tese.",
              sourceReference: null,
            },
          ],
        },
      ],
    },
    {
      title: "Validade e verdade",
      description: "A diferença entre um argumento válido, um argumento sólido e frases verdadeiras.",
      lessons: [
        {
          title: "Dedução e validade",
          summary:
            "Um argumento dedutivo é válido quando, se as premissas forem verdadeiras, a conclusão não pode ser falsa. Validade fala da forma do argumento, não da verdade das premissas.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "Quando um argumento dedutivo é válido?",
              options: [
                "Quando todas as premissas são verdadeiras",
                "Quando é impossível as premissas serem verdadeiras e a conclusão falsa",
                "Quando a conclusão é popular",
                "Quando tem mais de duas premissas",
              ],
              correctIndex: 1,
              explanation: "Validade é sobre a ligação: premissas verdadeiras garantiriam uma conclusão verdadeira.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "Um argumento pode ser válido mesmo com premissas falsas.",
              correctAnswer: true,
              explanation: "\"Todo peixe voa; o tubarão é peixe; logo o tubarão voa\" é válido na forma, mas tem uma premissa falsa.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete o termo.",
              sentenceWithBlank: "Um argumento válido com todas as premissas verdadeiras é chamado de ___.",
              options: ["sólido", "falacioso", "indutivo", "circular"],
              correctAnswer: "sólido",
              explanation: "Sólido (ou cogente) = válido + premissas verdadeiras. Por isso sua conclusão é garantidamente verdadeira.",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Ligue cada conceito à sua descrição.",
              pairs: [
                { left: "Validade", right: "Propriedade da forma do argumento" },
                { left: "Verdade", right: "Propriedade de uma proposição" },
                { left: "Solidez", right: "Validade com premissas verdadeiras" },
              ],
              explanation: "Proposições são verdadeiras ou falsas; argumentos são válidos ou inválidos.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Monte o silogismo clássico na ordem correta.",
              itemsInCorrectOrder: [
                "Todos os humanos são mortais.",
                "Sócrates é humano.",
                "Logo, Sócrates é mortal.",
              ],
              explanation: "Premissa geral, premissa particular e, por fim, a conclusão que decorre das duas.",
              sourceReference: null,
            },
          ],
        },
        {
          title: "Formas lógicas",
          summary:
            "Algumas formas de argumento são sempre válidas, como o modus ponens e o modus tollens. Outras parecem corretas, mas são inválidas, como afirmar o consequente.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "\"Se chove, a rua molha. Choveu. Logo, a rua molhou.\" Qual forma é essa?",
              options: ["Modus tollens", "Modus ponens", "Afirmação do consequente", "Negação do antecedente"],
              correctIndex: 1,
              explanation: "Modus ponens: se P então Q; P; logo Q.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "\"Se chove, a rua molha. A rua está molhada. Logo, choveu.\" é um argumento válido.",
              correctAnswer: false,
              explanation: "É a falácia de afirmar o consequente: a rua pode estar molhada por outro motivo, como uma mangueira.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete o modus tollens.",
              sentenceWithBlank: "Se é um gato, então é um mamífero. Não é um mamífero. Logo, não é um ___.",
              options: ["gato", "animal", "mamífero", "peixe"],
              correctAnswer: "gato",
              explanation: "Modus tollens: se P então Q; não Q; logo não P.",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Ligue cada forma ao seu esquema.",
              pairs: [
                { left: "Modus ponens", right: "Se P então Q; P; logo Q" },
                { left: "Modus tollens", right: "Se P então Q; não Q; logo não P" },
                { left: "Afirmar o consequente", right: "Se P então Q; Q; logo P" },
                { left: "Negar o antecedente", right: "Se P então Q; não P; logo não Q" },
              ],
              explanation: "As duas primeiras formas são válidas; as duas últimas são falácias formais.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Ordene as partes de um modus ponens.",
              itemsInCorrectOrder: ["Se estudo, aprendo.", "Estudo.", "Logo, aprendo."],
              explanation: "Condicional, afirmação do antecedente e conclusão com o consequente.",
              sourceReference: null,
            },
          ],
        },
      ],
    },
    {
      title: "Falácias comuns",
      description: "Erros de raciocínio que aparecem em debates, propagandas e redes sociais.",
      lessons: [
        {
          title: "Atacando a pessoa e o espantalho",
          summary:
            "O ad hominem ataca quem argumenta em vez do argumento, e o espantalho distorce a posição do outro para refutá-la com facilidade. Ambos fogem do ponto real da discussão.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "\"Você não pode falar de economia, você nem terminou a faculdade.\" Qual falácia é essa?",
              options: ["Espantalho", "Ad hominem", "Falso dilema", "Apelo à maioria"],
              correctIndex: 1,
              explanation: "Ad hominem: a crítica é dirigida à pessoa, não às razões que ela apresentou.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "No espantalho, a pessoa distorce a posição do adversário para atacá-la com mais facilidade.",
              correctAnswer: true,
              explanation: "O espantalho troca o argumento real por uma versão mais fraca e fácil de derrubar.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete a definição.",
              sentenceWithBlank: "Na falácia ad hominem, ataca-se a ___ em vez do argumento.",
              options: ["pessoa", "conclusão", "premissa", "estatística"],
              correctAnswer: "pessoa",
              explanation: "\"Ad hominem\" significa \"contra a pessoa\" em latim.",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Ligue cada exemplo à falácia.",
              pairs: [
                { left: "\"Ele defende isso porque é chato.\"", right: "Ad hominem" },
                { left: "\"Quer menos carros? Então quer proibir todo mundo de sair de casa!\"", right: "Espantalho" },
                { left: "\"Logo você, que fuma, vai falar de saúde?\"", right: "Tu quoque" },
              ],
              explanation: "O tu quoque (\"você também\") é um tipo de ad hominem que aponta a incoerência de quem fala.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Ordene como responder a um espantalho.",
              itemsInCorrectOrder: [
                "Perceber que sua posição foi distorcida",
                "Reafirmar sua posição real com clareza",
                "Pedir que o outro responda à posição real",
              ],
              explanation: "Desfazer a distorção devolve a discussão ao ponto que realmente está em debate.",
              sourceReference: null,
            },
          ],
        },
        {
          title: "Falso dilema e apelos",
          summary:
            "O falso dilema apresenta só duas opções quando existem outras. Já os apelos à autoridade ou à maioria trocam razões por prestígio ou popularidade.",
          questions: [
            {
              type: "multiple_choice",
              prompt: "\"Ou você apoia este projeto, ou é contra o progresso.\" Qual falácia é essa?",
              options: ["Falso dilema", "Ad hominem", "Ladeira escorregadia", "Petição de princípio"],
              correctIndex: 0,
              explanation: "Falso dilema: ignora alternativas, como apoiar o progresso e discordar deste projeto.",
              sourceReference: null,
            },
            {
              type: "true_false",
              prompt: "Citar um especialista na área em discussão é sempre uma falácia de apelo à autoridade.",
              correctAnswer: false,
              explanation: "Citar especialistas relevantes é legítimo. A falácia ocorre quando a autoridade não é da área ou é usada no lugar de provas.",
              sourceReference: null,
            },
            {
              type: "cloze",
              prompt: "Complete o nome da falácia.",
              sentenceWithBlank: "\"Milhões de pessoas acreditam nisso, então deve ser verdade\" é um apelo à ___.",
              options: ["maioria", "pessoa", "emoção", "ignorância"],
              correctAnswer: "maioria",
              explanation: "Popularidade não prova verdade. Também é chamada de argumentum ad populum.",
              sourceReference: null,
            },
            {
              type: "match_pairs",
              prompt: "Ligue cada falácia ao seu erro.",
              pairs: [
                { left: "Falso dilema", right: "Esconde alternativas" },
                { left: "Apelo à maioria", right: "Confunde popular com verdadeiro" },
                { left: "Apelo à autoridade", right: "Usa prestígio no lugar de provas" },
                { left: "Ladeira escorregadia", right: "Supõe uma cadeia de consequências sem justificar" },
              ],
              explanation: "Todas trocam uma justificativa real por um atalho que parece convincente.",
              sourceReference: null,
            },
            {
              type: "order_steps",
              prompt: "Ordene os passos para desmontar um falso dilema.",
              itemsInCorrectOrder: [
                "Identificar as duas opções oferecidas",
                "Perguntar se existem outras possibilidades",
                "Apresentar pelo menos uma alternativa",
                "Mostrar que a conclusão não se sustenta",
              ],
              explanation: "Basta uma alternativa plausível para mostrar que as duas opções não esgotam o problema.",
              sourceReference: null,
            },
          ],
        },
      ],
    },
  ],
};
