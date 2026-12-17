# GeoNotas · histórico de versões

Formato **MAIOR.MENOR.CORREÇÃO** (o mesmo do GeoEstudos):

- **MAIOR** (2.0.0): mudança de estrutura (ex.: novo ano letivo, planilhas de 2027).
- **MENOR** (1.5.0): recurso novo.
- **CORREÇÃO** (1.4.2): ajuste de texto, visual ou conserto, sem recurso novo.

A versão do app e a do robô aparecem no rodapé do GeoNotas. O robô (Google Apps Script) tem numeração própria (v1, v2…): sempre que ele muda, é preciso colar o código novo e fazer uma nova versão da implantação.

## 1.22.0 — 17/12/2026
- **Lançar → RF:** no fim do ano aparece o bloco da recuperação final, só com os alunos que estão nela (média anual, nota mínima, campo da nota e resultado na hora). A nota vai para a coluna RECUP. FINAL da planilha.
- **Ficha do aluno e Um por vez:** seção Recuperação final (quando o aluno está nela) e botão “Registrar saída” no rodapé.
- **Blocos:** colunas novas sem bloco próprio (ex.: um projeto do período) aparecem com o nome do cabeçalho da planilha, em vez de “Outros”.

## 1.21.0 · Robô v21 — 16/12/2026
- **Resultados:** as médias do 1º ao 3º período e a nota da recuperação final podem ser digitadas no app (alunos que chegam de outra escola com notas atrasadas). Situação de cada aluno (aprovado, recuperação final, aprovado na RF, reprovado) e “Precisa” = nota mínima na RF.
- **Saída de alunos:** toque no nome do aluno em Resultados para registrar a saída (com data). Ele some da chamada, das notas, das correções e dos relatórios; fica riscado no fim da aba Resultados, com botão para desfazer. Na planilha, coluna SAÍDA na RESULT. FINAIS e SITUAÇÃO = SAIU.
- **Notas:** coluna do Projeto Patrimônio num bloco próprio; o resultado do 4º período passa a ser o RESULTADO 4P.
- Robô v19–v21: Patrimônio e recuperação final (montarPatrimonioERF), períodos conforme o GEDUC (gravarPeriodosGEDUC), saídas (montarSaidas e ação `saida`).

## Robô v17 · 14/12/2026 · planilhas com 1 casa decimal
- Nova função arredondarNotas() (rodar uma vez no editor): envolve em ROUND(…;1) as fórmulas da Nota 1, da Média da Nota 2 e da Média da recuperação paralela na aba NOTAS do período, nas 6 turmas. A FINAL passa a ser a média exata das 3 notas lançadas no GEDUC.
- FINAL, Média regular e Resultados não são arredondados (evita 6,97 virar 7,0). Notas digitadas (avaliação diferenciada, transferidos) não são tocadas.
- desfazerArredondamento() volta as fórmulas ao original. prepararAno() e novoPeriodo() levam as fórmulas arredondadas para as abas novas.
- Simulado com as planilhas de 14/12, 21h30: nenhum dos 171 alunos muda de situação.

## 1.20.0 · 14/12/2026 · notas com 1 casa decimal
- Todas as notas e médias aparecem com no máximo 1 casa decimal (arredondamento meio para cima): Notas, Lançar, ficha, Resultados, Relatórios e correção pela câmera. Inteiros aparecem sem casa (8, 10).
- Nota digitada no app é gravada na planilha já com 1 casa (6,25 vira 6,3).
- Exceção de segurança: médias entre 6,95 e 6,99 aparecem como 6,9 (e não 7,0), para ninguém parecer aprovado estando abaixo de 7 na planilha.
- As fórmulas da planilha continuam calculando com todas as casas; o app só arredonda o que mostra e o que grava. Robô não muda.

## 1.19.0 · 14/12/2026 · atividade em grupo
- Gabarito com a opção "Atividade em grupo": a câmera lê um cartão por grupo e mostra a lista da turma; toque nos alunos do grupo e "Salvar … para N alunos e ler o próximo cartão" (o botão fica sempre visível).
- Quem já tem nota aparece apagado, com a nota e o grupo; tocar nele passa o aluno para o grupo atual. Leitura com alerta abre antes a conferência das bolinhas ("ver leitura" sempre disponível).
- Relatórios → Questões: cada cartão conta uma vez (um grupo não pesa mais que um aluno sozinho); quem errou aparece como "Grupo 2 (nomes)".
- Precisa do robô v16.

## Robô v16 · 14/12/2026 · grupos
- respSalvar aceita uma lista de alunos (mesmo cartão para todos) e guarda o grupo na nova coluna GRUPO da aba RESPOSTAS; gabaritos guardam a opção de grupo.
- Descrição da implantação: "v16 · atividade em grupo".

## 1.18.0 · 14/12/2026 · gabaritos das atividades e análise por questão
- Lançar → Nota 2: "Corrigir atividade pelo gabarito", com a lista de gabaritos do ano escolar (vale para as duas turmas) e "Novo gabarito": nome, 1 a 30 questões (A–D), resposta certa de cada questão, para onde vai a nota (atividade da aula de aprofundamento ou da Nota 2) e se marca presença/entrega.
- Nota proporcional aos acertos (15 de 20 = 7,5). Até 10 questões: o quadro no canto da página; 11 a 15: cartão de 15; 16 a 20: cartão de 20; 21 a 30: cartão de 30 (em geonotas/cartoes, PDF e imagem).
- Cada correção pela câmera (provas e atividades) guarda as respostas do aluno na aba RESPOSTAS.
- Relatórios → Questões: porcentagem de acerto de cada questão, alternativa errada mais marcada e, ao tocar, quem não acertou e o que marcou.
- Leitor: modelos para os cartões grandes; testado em 110 fotos simuladas (ângulos, distância, folha de cabeça para baixo, marcação dupla) sem erro.
- Precisa do robô v15.

## Robô v15 · 14/12/2026 · gabaritos e respostas
- Ações gabs, gabSalvar, gabExcluir (gabaritos guardados pelo robô, por ano letivo) e respostas, respSalvar (aba RESPOSTAS de cada turma; grava também a nota e a caixinha de presença/entrega).
- Descrição da implantação: "v15 · gabaritos das atividades e respostas".

## 1.17.0 · 13/12/2026 · aba Relatórios
- Nova aba Relatórios na barra de baixo, só de leitura (a planilha não muda), com três partes:
  - Turma: panorama do período (média regular, quantos abaixo de 7, frequência), média de cada nota, lista de atenção (toque abre a ficha) e entregas por capítulo (toque numa porcentagem mostra quem não entregou).
  - Aluno: evolução nos 4 períodos, notas do período, quanto falta para 28, pendências, observações e "Exportar ficha em PDF".
  - Conselho: aprovados, recuperação e avaliação diferenciada, no período ou no ano, com "Exportar ata em PDF (paisagem)".
- Avisa quando o resultado é provisório (Desempenho não lançado, prova sem nota). Médias entre 6,95 e 7 aparecem com duas casas (6,96), para não parecerem aprovadas.
- A frequência só entra quando a Chamada do GeoNotas cobre pelo menos 80% dos dias; senão o app avisa que a oficial está no GEDUC. Robô não muda.
- Análise das provas por questão fica para a próxima etapa (precisa guardar as respostas lidas pela câmera).

## 1.16.2 · 13/12/2026 · Um por vez sem a rubrica
- No modo Um por vez, o Desempenho ficava em "Carregando a rubrica" (a rubrica só era ligada na ficha do aluno). Agora esse modo mostra a nota de desempenho como antes; a rubrica fica na ficha do aluno (Notas → Por aluno, ou o círculo em Lançar → Nota 1).

## 1.16.1 · 13/12/2026 · rubrica não fica mais presa em "Carregando"
- Se o robô ou a montagem da rubrica dá erro, a ficha mostra a mensagem e um botão "Tentar de novo", em vez de ficar em "Carregando a rubrica" para sempre.
- A rubrica abre sem esperar a Chamada; a Assiduidade aparece quando a Chamada termina de carregar. Robô não muda.

## 1.16.0 · 13/12/2026 · desempenho pela rubrica e retirada de sala
- Ficha do aluno → Nota 1: o Desempenho passa a ser avaliado por 4 critérios (Assiduidade, Participação, Responsabilidade, Convivência), cada um com 2,5 · 1,5 · 0,5, mais um ajuste fino de ±0,5 (justificar nas observações). Grava sozinho quando os 4 estão escolhidos: o total vai para a coluna DESEMPENHO e os níveis ficam na aba DESEMPENHO 4P.
- Assiduidade vem da Chamada (faltas justificadas não contam) só quando a Chamada cobre pelo menos 80% dos dias de aula já passados; senão o app avisa "Chamada incompleta" e o nível é escolhido à mão.
- Notas de desempenho lançadas antes da rubrica continuam valendo: a ficha oferece "Manter" ou "Avaliar pela rubrica".
- Lançar → Nota 1: ● avaliado pela rubrica, ○ nota lançada antes; tocar no círculo abre a rubrica do aluno.
- Chamada do dia: botão ⤴ "Retirado de sala" para aluno presente levado à coordenação. Afeta só a Convivência: 1 retirada → no máximo 1,5; 2 ou mais → 0. A Frequência ganhou a coluna Saídas.
- Precisa do robô v14.

## Robô v14 · 13/12/2026 · rubrica, retirada de sala e virada de ano
- Ações novas desemp e desempSalvar (aba DESEMPENHO nP criada sozinha); a chamada grava "RETIRADO DE SALA" na observação do aluno.
- Virada de ano, rodando no editor do Apps Script: prepararAno() cria as planilhas do ano seguinte (sem alunos e sem notas, fórmulas refeitas, capítulos a partir de 1, cadernos e resultados puxando os nomes da aba NOTAS 1P); depois de colar as listas, ativarNovoAno() passa o GeoNotas para elas. No fim de cada período, novoPeriodo() cria as abas do período seguinte e liga a coluna dele nos resultados. As planilhas de 2026 não são alteradas.
- Descrição da implantação: "v14 · rubrica do desempenho, retirada de sala e virada de ano".

## 1.15.0 · 13/12/2026 · notas digitadas em azul
- Numa coluna que a planilha calcula por fórmula, a nota digitada (ex.: aluno transferido que chegou sem nota) aparece em azul, tracejada e com ✎, em Notas e em Resultados.
- O app não recalcula essas notas por cima: mostra o valor que você atribuiu. Robô não muda.

## 1.14.0 · 11/12/2026 · câmera da correção na horizontal
- A câmera da correção de provas segue a posição do celular: de lado, a moldura ocupa a tela toda e as bolinhas ficam maiores na imagem.
- Botão "Girar": trava a câmera na horizontal em tela cheia (fica guardado neste celular); tocar de novo volta a seguir o celular.
- A conferência continua em pé e a câmera volta a deitar no próximo aluno. Robô não muda.

## 1.13.4 · 05/12/2026 · Um por vez mantém o aluno ao trocar de aba
- No modo Um por vez, ao passar de Notas para Cadernos (ou Resultados), aparecia o aluno vizinho. O app guardava a linha da planilha, e cada aba começa a lista numa linha diferente. Agora guarda o nome do aluno.

## Robô v13 · 04/12/2026 · questão escrita corrigida no Google Forms
- Formulários com questão de parágrafo (corrigida à mão no Forms) eram importados com a nota só das objetivas (ex.: 5) e nunca mais mudavam.
- Agora, a cada hora, quando a questão escrita é corrigida no Forms, a nota sobe na planilha. Só troca se a célula ainda tem a nota importada sem a escrita (nota digitada à mão não é tocada) e usa o primeiro envio do aluno.
- Para atualizar na hora: no editor do Apps Script, rodar a função atualizarCorrecoesDoForms.
- Descrição da implantação: "v13 · notas da questão escrita corrigida no Forms".

## 1.13.3 · 02/12/2026 · gabarito oficial na conferência
- Na tela de conferência da correção de provas, o gabarito oficial do ano aparece logo abaixo da grade lida, para conferir de relance.

## 1.13.2 · 02/12/2026 · botão Voltar na correção de provas
- O botão Voltar do celular fecha a câmera/conferência e volta à lista de alunos (antes saía para o Painel do professor).

## 1.13.1 · 02/12/2026 · correção de provas mais ágil
- "Salvar e próximo" não espera mais o robô: a nota aparece na hora e o próximo aluno já abre; a gravação segue por trás (o topo mostra "salvando 2…").
- Cada prova grava numa célula própria, então uma gravação não apaga a outra. Se alguma falhar, aparece um aviso com o nome do aluno.

## 1.13.0 · 02/12/2026 · correção de provas pelo gabarito
- Em Notas → Lançar → Nota 3: botão "Corrigir provas pelo gabarito" e 📷 em cada aluno.
- A câmera lê o gabarito ao vivo, guiada pelos 4 quadrados pretos (como um leitor de QR Code). Nenhuma imagem é salva nem enviada.
- Tela de conferência: verde = certa, vermelho = errada (contorno tracejado mostra a certa), amarelo = duas marcações (anulada). Marcas fracas e questões sem marcação pedem conferência; um toque corrige a leitura.
- 1 ponto por questão; a nota vai para a coluna PROVA. Em sequência, só lê a próxima prova depois que a anterior sai da frente da câmera. "Pular aluno" e "marcar à mão" disponíveis.
- Gabaritos das provas do 4º período de 2026 já incluídos (7º A–D; 8º e 9º A–E), editáveis em "Editar".
- Robô não muda.

## 1.12.1 · 01/12/2026 · chamada não desmarca mais sozinha
- Corrigido: ao marcar um aluno enquanto a marcação anterior ainda estava sendo gravada, a resposta do servidor apagava a marcação nova e o aluno aparecia desmarcado segundos depois.
- Agora as gravações vão uma de cada vez e nenhuma marcação pendente é descartada. Robô não muda.

## Robô v12 · 09/11/2026

- Fixação do GeoEstudos com **questão escrita**: a nota só é importada depois que o professor corrigir. Enquanto isso, o aluno não recebe zero, e um envio posterior pelo formulário não conta (o primeiro envio continua valendo).

## Robô v11 · 09/11/2026

- A importação automática junta os formulários e as **Atividades de Fixação feitas no GeoEstudos**: vale o primeiro envio de cada aluno, venha de onde vier.
- Três dias depois do prazo da fixação, quem não enviou fica com **0** na atividade (uma vez por turma e capítulo; um formulário importado à mão pode substituir o zero).
- Nomes do app que não batem com segurança aparecem no registro da última importação, para conferir.

## 1.12.0 · 08/11/2026

- Seletores com seta própria, afastada da borda (antes ficava quase fora do campo).
- Cor da turma (verde 7º, laranja 8º, roxo 9º) no botão ativo "Por capítulo / Por aluno" e no seletor de capítulo, igual ao menu de baixo. Visto e notas continuam em verde/vermelho.

## Planejado para 2027
- Chamada: registro do conteúdo do dia, a partir do planejamento mensal.

## 1.11.0 · 26/10/2026 · cores iguais às da planilha
- Notas (NOTAS 4P): todas as notas, inclusive N1, N2, N3, recuperação e os campos de digitação, ficam verdes a partir de 7 e vermelhas abaixo de 7.
- Cadernos: a nota do caderno segue o mesmo verde/vermelho.
- Resultados: períodos e média final em verde/vermelho; Soma verde a partir de 28, azul de 21 a 27,9, vermelha abaixo de 21; "Para 28" verde abaixo de 7, amarelo igual a 7, vermelho acima de 7.
- Robô continua v10.

## 1.10.0 · 26/10/2026 · 4º período liga/desliga nos Resultados
- Botão "4º período" na aba Resultados (também no modo Um por vez).
- Ligado: a nota parcial do 4º entra na soma, no "Para 28" e na média, para acompanhar a dedicação no período.
- Desligado: o 4º fica fora da conta e a coluna vira "Precisa no 4º": a nota que falta para somar 28 (média 7). 0 = já garantido; acima de 10 = não alcança só com o 4º.
- Se a planilha deixar o 4º em branco até o fim do ano, o parcial vem da Final da aba NOTAS 4P.
- A planilha não muda. Robô continua v10.

## Robô v10 · 25/10/2026 · ignora respostas de anos anteriores
- Os formulários de atividades são reaproveitados e ainda guardavam as respostas de 2025. O robô agora só lê respostas enviadas a partir de 30 dias antes do início do período (09/09/2026).
- Descrição da implantação: "v10 · ignora respostas antigas dos formulários".

## 1.9.0 · 25/10/2026 · cores liga/desliga nos Resultados
- Botão "Cores" na aba Resultados (também no modo Um por vez): ligado, as notas de cada período e a média ficam verdes a partir de 7 e vermelhas abaixo de 7; desligado, a tabela fica neutra. A escolha fica guardada no aparelho.
- Ao arrastar a tabela para o lado, os cabeçalhos (1º P, 2º P…) somem atrás da coluna "Aluno", no mesmo corte dos nomes, em vez de avançarem sobre ela.
- Robô continua v9.

## 1.8.4 · 25/10/2026 · teclado não cobre mais a caixa de texto
- Com o teclado aberto, a ficha do aluno encolhe para a parte visível da tela e a caixa de observações (ou a nota em edição) sobe para o meio.

## 1.8.3 · 25/10/2026 · atalho para as observações
- No alto da ficha do aluno (aba Notas), o botão "✎ Observações sobre este aluno" leva direto à caixa de texto.

## 1.8.2 · 25/10/2026 · botões da chamada equilibrados
- "Todos presentes" e "Desmarcar todos" dividem a largura meio a meio, com a mesma altura; ficam apagados quando não há o que fazer.

## 1.8.1 · 25/10/2026 · desmarcar na chamada
- Tocar de novo em P, F ou FJ já marcado desmarca o aluno.
- Novo botão "Desmarcar todos" (pede confirmação). Se ninguém ficar marcado, o dia volta a "pendente" e sai da planilha.
- Robô continua v9.

## 1.8.0 · 25/10/2026 · alinhamento com o GeoEstudos
- Abas embaixo (Notas, Cadernos, Chamada, Resultados), como no GeoEstudos; topo limpo com "‹ GeoEstudos", "Um por vez" e ↻.
- Cada turma ganha a cor do seu ano (7º verde, 8º laranja, 9º roxo).
- Cores das notas só onde decidem: Média regular e Final (verde a partir de 7, vermelho ▼ abaixo). N1, N2, N3 e RP ficam neutras.
- Ficha do aluno com seções no estilo do GeoEstudos (Média regular, Recuperação paralela, Final, Observações).
- Nomes das colunas em linguagem de leitura: "ATIV. C12" vira "Atividade · Cap. 12".
- Importar formulários agora fica em Lançar → Nota 2.
- Chamada por semana: ‹ › troca a semana e cada dia mostra se está feita, pendente, futura ou sem aula.
- Botões P/F/FJ e campos maiores (44 px), foco visível pelo teclado e "Sair do GeoNotas" no rodapé.
- Robô continua v9 (nada a atualizar no Apps Script).

## 1.7.1 · 25/10/2026 · robô v9
- Chamada: todas as datas do período aparecem, inclusive as futuras (marcadas como futuras). Nelas dá para registrar NA com antecedência; a presença abre no dia.

## 1.7.0 · 25/10/2026 · robô v9
- Nova aba Chamada: dias de aula de cada turma pelo horário semanal (segunda: 81, 82, 91; quinta: 71, 72; sexta: 91, 92), feriados nacionais, P / F / FJ por aluno, botão Todos presentes e totais do dia. Salva sozinha na aba CHAMADA da planilha da turma.
- NA (não houve aula) ao lado da data: dia todo ou parte das aulas, com justificativa (inclusive ausência do professor).
- Faltas contadas por aula; aba Frequência com % de cada aluno, alerta abaixo de 75%, faltas seguidas e chamadas pendentes.

## 1.6.0 · 25/10/2026 · robô v8
- Observações do professor na ficha de cada aluno (Por aluno): registro com data e hora, guardado na aba OBSERVAÇÕES da planilha da turma (criada automaticamente). Não aparecem no modo Um aluno por vez.

## 1.5.0 · 25/10/2026 · robô v7
- Aba Notas organizada por blocos: Nota 1 (desempenho + caderno), Nota 2 (atividades), Nota 3 (prova) → Média regular; Recuperação paralela → Final.
- Novo modo Resumo: todas as notas da turma lado a lado (N1, N2, N3, MR, RP, FINAL).
- Modo Lançar: escolha o bloco e a atividade; a marcação e a nota da atividade ficam lado a lado, com o resultado do bloco ao lado do nome.
- Ficha do aluno (Por aluno e Um aluno por vez) mostra como cada nota foi formada, com o resultado de cada bloco.

## 1.4.1 · 24/10/2026 · robô v7
- Importação: resposta sem aluno identificado fica na lista até você escolher o aluno; nova opção "descartar esta resposta".
- Registro do que já foi importado passa a usar o nome do aluno (resiste à inclusão de alunos no meio da lista).
- Versão do app e do robô no rodapé.

## 1.4.0 · 24/10/2026 · robô v6
- Importação automática de hora em hora das respostas com nome conferido; nunca sobrescreve nota já lançada.
- Respostas já importadas não reaparecem; aviso "Não há respostas novas".

## 1.3.0 · 24/10/2026 · robô v5
- Importação das notas dos formulários de atividade do período 4, com conferência dos nomes. Vale o primeiro envio; nota = pontos ÷ total × 10.

## 1.2.0 · 24/10/2026
- Cores Sépia e Claro do GeoEstudos; botões das turmas na largura toda; modo "um aluno por vez" para mostrar notas sem expor os colegas.

## 1.1.0 · 24/10/2026 · robô v4
- Entrada com senha própria; a tela passa a morar no GitHub, como página do GeoEstudos (botão no painel do professor e volta ao painel).

## 1.0.0 · 24/10/2026 · robô v1
- Primeira versão: lançamento por atividade ou por aluno, cadernos e resultados finais, lidos e gravados direto nas planilhas "Controle [turma] | Geografia | 2026".
