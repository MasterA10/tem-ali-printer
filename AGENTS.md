# Instruções para agentes

## Contexto do projeto

Este repositório contém o Print Agent, um serviço local de impressão para integrar sistemas web a impressoras físicas ou virtuais. O código está organizado em áreas como API, fila de impressão, adaptadores de impressoras, templates ESC/POS, configuração e inicialização do aplicativo. Antes de alterar uma área, leia os módulos relacionados e siga os contratos e padrões já existentes.

## Sobre `REPOSITORIO-ORIGINAL.md`

[`REPOSITORIO-ORIGINAL.md`](./REPOSITORIO-ORIGINAL.md) documenta a estratégia de manutenção deste projeto como uma versão personalizada do XP Thermal Service. Ele define o repositório proprietário como destino de desenvolvimento e distribuição (`origin`) e o repositório original como referência de melhorias (`upstream`). Também descreve como preservar a identidade própria do produto, manter o motor de impressão sempre que viável, integrar mudanças do upstream com revisão e testes, e respeitar licenças e avisos de terceiros.

Consulte esse documento antes de mudanças que afetem a origem do código, o motor de impressão, a identidade do produto, dependências ou integração com o upstream. Em especial, não publique no upstream nem faça sincronizações ou integrações automáticas. Preserve personalizações e histórico; não use operações Git destrutivas ou force push sem autorização explícita.

## Orientações de trabalho

- Examine os arquivos existentes e o estado do Git antes de editar; preserve alterações locais do usuário.
- Prefira reutilizar os módulos atuais e manter baixo acoplamento entre integrações proprietárias e o motor de impressão.
- Trate alterações no núcleo de impressão com cuidado e documente decisões arquiteturais relevantes.
- Não remova avisos legais nem introduza dependências sem considerar suas licenças.
- A interface e os materiais do produto devem priorizar a identidade Tem Ali. Mantenha a atribuição ao XP Thermal Service e à XenithPulse em **Configurações → Sobre → Créditos de código aberto e licenças**, sem ocupar a navegação ou o rodapé principal.
- Preserve o arquivo `LICENSE` e o texto integral da licença MIT nas cópias distribuídas. A atribuição pode ficar em uma seção secundária, mas deve continuar acessível e nunca ser removida ou apresentada de forma enganosa.
- Não publique código, crie releases ou altere remotes sem autorização explícita.
- Ao propor mudanças em comportamento, indique quais verificações ou testes são pertinentes; não afirme que foram executados se não foram.
