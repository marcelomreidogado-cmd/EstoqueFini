---
name: corrigir-ponto
description: Corrige um dia da Folha de Ponto no banco real (fini_folha_ponto) com registro do "antes" em fini_auditoria — tipo errado (Folga extra, Falta), batida apagada, saída esquecida, anotação no lugar errado. Use quando o Marcelo pedir para corrigir o ponto de uma funcionária ("corrige o 30/11 da Jeanny", "volta as batidas", "tira as faltas"), nunca por conta própria.
disable-model-invocation: true
---

# Corrigir um dia da Folha de Ponto

Só com pedido do Marcelo nesta conversa, dizendo **quem** e **qual dia** (ou "todos os que o conferente-ponto achou").
Cada gravação pede confirmação (gancho `confirmar-gravacao-banco.py`). Banco: `projects/ficha-tecnica-burger/databases/(default)/documents`.

## 1. Entender antes de mexer
1. Ler o dia: `fini_folha_ponto/{AAAA-MM}` com máscara `funcionarias.<Nome>.dias.\`DD\`` (nome com espaço: `` funcionarias.`Ana Carolina`.dias.`27` ``).
2. Ler a escala do mesmo dia: `fini_escala/{AAAA-MM}` → `dias.DD` (`folga`, `tipoFolga`, `slots[].nome`).
3. Ler as batidas guardadas: `registrosPonto[]` (campo, hora, `registradoEm`, origem `ID_FUNCIONARIA_CONFIRMADO`). Elas são a prova do que aconteceu.
4. Ver quem mexeu: `alteradoManualPor` = `TIPO_LIVRE` (loja) ou `ADMIN` (Marcelo), e `alteradoManualEm`.

## 2. Decidir (e perguntar quando não der para saber)
| Situação | Correção |
|---|---|
| "Folga extra"/"Falta" num dia que a escala tem como folga normal da semana (dom–sáb) | tirar o tipo manual → o dia segue a escala (Folga) |
| Batida em `registrosPonto` que não está na linha | devolver a hora ao campo e tirar o tipo de ausência |
| Funcionária saiu da loja | tirar as faltas depois do último dia; batidas guardadas voltam |
| Folga de compensação de feriado (`tipoFolga:"feriado"` na escala) | **não** é erro — não mexer |
| Mudado pelo **ADMIN** (Marcelo) | **perguntar antes**: pode ter sido de propósito |
| Não dá para saber o motivo (dia sem batida e sem folga na escala) | **perguntar**: folga extra, compensação ou falta? Mostrar as batidas guardadas antes de perguntar — nunca dizer "não trabalhou" sem olhar `registrosPonto` |

## 3. Gravar com registro
1. **Primeiro** o registro em `fini_auditoria` (id `ponto_<AAAA-MM>_<Nome>_<DD>_<motivo>`): `em`, `por: "Claude (pedido do Marcelo)"`, `colecao`, `campo`, `motivo` (frase com o saldo antes → depois) e `antes` (o dia como estava).
2. **Depois** a mudança com `updateMask` só nos campos do dia (nunca o documento inteiro). Campo na máscara e ausente no documento = apagado (assim se tira `tipo`, `tipoManual`, `jornada`, `intervalo`, `alteradoManualEm/Por`).
3. Ler de novo o dia para conferir o que ficou.

## 4. Conferir o saldo e contar
- Recalcular o saldo do mês com o próprio sistema (dados fictícios = cópia do banco, sem gravar) e dizer **antes → depois**.
- Resposta ao Marcelo: tabela Dia | Estava | Ficou, saldos, e o que ficou para ele decidir.
- Se a correção revelar um defeito do sistema (ex.: trocar o tipo apagava batidas — V87), corrigir o código também, com versão nova.
