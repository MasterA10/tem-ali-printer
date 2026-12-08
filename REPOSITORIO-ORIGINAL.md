## Estratégia de versionamento e manutenção do Upstream

### 1. Contexto do projeto

Este projeto é uma versão derivada e personalizada do XP Thermal Service,
desenvolvida para integrar um ecossistema proprietário de soluções para
restaurantes.

O código deste repositório é distribuído sob a licença MIT (ver `LICENSE`).
A identidade visual e comercial Tem Ali pode evoluir independentemente, mas
a licença e os avisos de copyright do projeto-base devem acompanhar as cópias
distribuídas.

O objetivo é reaproveitar o motor de impressão open source, mantendo
independência tecnológica, identidade visual própria, funcionalidades
exclusivas e controle sobre o ciclo de desenvolvimento e distribuição.

### 2. Configuração dos repositórios Git

O projeto deve manter dois remotes independentes:

- `origin`: repositório proprietário, utilizado para desenvolvimento,
  versionamento, CI/CD e distribuição do produto.
- `upstream`: repositório original do XP Thermal Service, utilizado
  exclusivamente como fonte de referência, melhorias e correções.

Repositório upstream:

https://github.com/xenithpulse/xp-thermal-service.git

#### Regras obrigatórias

- Nunca realizar push para o upstream.
- Nunca remover ou alterar o upstream sem autorização explícita.
- Todas as alterações proprietárias devem ser enviadas ao origin.
- Nunca sincronizar automaticamente o código com o upstream.
- Nunca sobrescrever personalizações locais com código original.
- Nunca utilizar force push sem autorização explícita.
- Verificar o destino do push antes de publicar alterações.
- Preservar o histórico de commits sempre que possível.

### 3. Estratégia White Label

O produto deve possuir identidade visual e comercial independente
do projeto original.

Na interface e nos materiais distribuídos, priorizar a identidade Tem Ali.
Manter a atribuição ao XP Thermal Service e à XenithPulse em uma área
secundária de créditos/licenças (por exemplo, Configurações → Sobre), sem
poluir a navegação ou o rodapé principal. Não reproduzir trechos de código
original na interface.

As personalizações podem incluir:

- Nome comercial.
- Logotipo e ícones.
- Identidade visual e design system.
- Interface de gerenciamento.
- Instalador e executáveis.
- Metadados da aplicação.
- Documentação comercial.
- Integrações proprietárias.
- Configurações e funcionalidades exclusivas.

Sempre que possível, centralizar as configurações de branding
em arquivos ou módulos específicos.

Evitar espalhar nomes comerciais, cores, logotipos e demais
informações de marca diretamente pelo código-fonte.

Não remover avisos legais, direitos autorais ou atribuições
exigidas pelas licenças do projeto original e suas dependências.

### 4. Preservação do motor de impressão

O motor de impressão original deve ser preservado sempre que
tecnicamente viável.

Priorizar:

- Composição em vez de modificações invasivas.
- Adapters para integrações externas.
- Separação entre regras de negócio e infraestrutura.
- Configurações centralizadas.
- Interfaces e contratos bem definidos.
- Compatibilidade retroativa das APIs.
- Baixo acoplamento entre módulos proprietários e código original.

Modificar diretamente o núcleo de impressão somente quando
necessário para corrigir problemas, melhorar a segurança,
adicionar compatibilidade ou implementar requisitos técnicos.

Toda modificação relevante no núcleo deve ser documentada,
justificada e acompanhada de testes.

### 5. Incorporação de atualizações do Upstream

Atualizações do projeto original nunca devem ser incorporadas
automaticamente.

Antes de incorporar qualquer atualização:

1. Verificar se existem alterações locais não commitadas.
2. Buscar as atualizações com `git fetch upstream`.
3. Identificar os commits e arquivos modificados.
4. Analisar impactos nas funcionalidades proprietárias.
5. Verificar alterações de licenças e dependências.
6. Criar uma branch isolada de integração.
7. Incorporar somente as alterações necessárias.
8. Resolver eventuais conflitos preservando os requisitos do produto.
9. Executar os testes relevantes e de regressão.
10. Submeter a integração para revisão antes do merge na main.

Priorizar cherry-pick de commits específicos quando a atualização
integral do upstream não for necessária.

Exemplo de inspeção:

    git fetch upstream
    git log main..upstream/main --oneline
    git diff main upstream/main

Confirmar previamente o nome da branch principal do upstream.

Nunca executar merge, rebase ou pull do upstream diretamente
na branch main sem autorização explícita.

### 6. Estratégia de branches

Utilizar a seguinte convenção:

- `main`: versão estável do produto.
- `develop`: desenvolvimento integrado, quando necessário.
- `feature/*`: novas funcionalidades.
- `fix/*`: correções de bugs.
- `hotfix/*`: correções críticas de produção.
- `integration/upstream-*`: integração de atualizações externas.
- `refactor/*`: melhorias estruturais.

Exemplos:

- `feature/white-label`
- `feature/print-agent-api`
- `feature/printer-emulator`
- `fix/duplicate-print`
- `integration/upstream-v2`

Não criar branches permanentes desnecessárias.

### 7. Arquitetura e integração com o ecossistema

O Print Agent deve funcionar como um serviço local independente,
responsável pela comunicação entre o navegador e as impressoras.

Fluxo principal:

    Sistema web
        -> API local autenticada
        -> Print Agent
        -> Fila de impressão
        -> Impressora física ou virtual

O Print Agent não deve assumir responsabilidades pertencentes
ao sistema central de gerenciamento de pedidos.

Priorizar:

- Comunicação por API local.
- Contratos JSON versionados.
- Autenticação das requisições.
- Restrição de origens autorizadas.
- Controle de duplicidade.
- Tratamento de falhas.
- Logs estruturados.
- Configuração independente de impressoras.
- Compatibilidade com diferentes protocolos de impressão.
- Baixo consumo de recursos.
- Inicialização automática com o sistema operacional.

### 8. Testes e garantia de qualidade

O projeto deve permitir desenvolvimento e testes sem depender
obrigatoriamente de uma impressora física.

Utilizar emuladores de impressão térmica para validar:

- Recebimento e validação de JSON.
- Conversão de pedidos em comandos de impressão.
- Produtos, adicionais e observações.
- Formatação de comandas.
- Caracteres especiais e acentuação.
- Fila de impressão.
- Idempotência.
- Reconexão e recuperação de falhas.
- Comunicação entre navegador e Print Agent.

Testes virtuais não substituem a homologação em hardware real.

Não declarar compatibilidade com modelos de impressoras ou
versões do Windows sem evidências de testes.

### 9. Estratégia de CI/CD

O Print Agent deve possuir ciclo de desenvolvimento, testes,
versionamento e distribuição independente dos demais produtos
do ecossistema.

Priorizar:

- Testes seletivos por impacto.
- Execução paralela de tarefas independentes.
- Cache de builds e testes determinísticos.
- Testes unitários.
- Testes de integração.
- Testes de contrato.
- Testes end-to-end dos fluxos críticos.
- Builds reproduzíveis.
- Versionamento semântico.
- Distribuição gradual de atualizações.
- Possibilidade de rollback.

Evitar executar toda a suíte de testes do ecossistema quando
uma alteração estiver isolada ao Print Agent.

Alterações em contratos compartilhados devem validar todos
os consumidores potencialmente afetados.

### 10. Licenciamento e propriedade intelectual

Preservar os arquivos LICENSE e os avisos de direitos autorais
exigidos pelas licenças aplicáveis.

Este repositório contém a licença MIT com o aviso `Copyright (c) 2026
XenithPulse`. Preservar o texto integral da licença nas distribuições e
manter a atribuição ao projeto original acessível na seção de créditos.
Uma apresentação visual discreta não autoriza remover nem ocultar o aviso
de licença exigido nas cópias do software.

Verificar a licença de cada nova dependência antes de incorporá-la.

Não assumir que todo código disponível publicamente possui
autorização para utilização comercial.

Não introduzir dependências com obrigações incompatíveis com
a estratégia comercial do produto sem autorização explícita.

Manter uma relação atualizada das dependências e licenças
de terceiros utilizadas na distribuição.

### 11. Comportamento obrigatório dos agentes de IA

Antes de implementar qualquer alteração:

1. Analisar a arquitetura e os arquivos existentes.
2. Verificar o estado atual do Git.
3. Identificar possíveis impactos no motor original.
4. Reutilizar funcionalidades existentes sempre que possível.
5. Evitar duplicação de código.
6. Preservar alterações locais realizadas pelo usuário.
7. Implementar testes proporcionais ao impacto da alteração.
8. Documentar decisões arquiteturais relevantes.

Os agentes não devem:

- Reescrever componentes funcionais sem justificativa.
- Descartar alterações locais do usuário.
- Executar comandos Git destrutivos sem autorização.
- Publicar código ou criar releases sem autorização.
- Incorporar atualizações externas automaticamente.
- Remover funcionalidades existentes sem aprovação.
- Expor credenciais, tokens ou informações proprietárias.
- Introduzir complexidade arquitetural desnecessária.
- Declarar testes como aprovados sem executá-los.

### 12. Princípio arquitetural fundamental

O XP Thermal Service deve ser tratado como uma base tecnológica
reutilizável, e não como uma dependência que controla a evolução
do produto proprietário.

A arquitetura deve preservar a liberdade de incorporar melhorias
externas, substituir componentes e evoluir independentemente.

Reutilizar o que já funciona.
Personalizar o que gera valor.
Isolar o que pode mudar.
Testar o que pode quebrar.
Preservar a independência do produto.
