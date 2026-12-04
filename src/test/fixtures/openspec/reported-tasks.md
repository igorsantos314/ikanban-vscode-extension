# Tasks

## 1. Consolidar o banco dentro da API

- [ ] 1.1 Consolidar `packages/proto_gestao_database/lib/**` em `api/lib/database/drift/**` (`database.dart`, `tables/`, `mapper/`, `provisioning/`, `schema_version.dart`, `app_database_path_resolver.dart`); o movimento físico/versionamento é responsabilidade do usuário — a implementação só edita conteúdo/imports; verificar que `api/lib/database/drift/database.dart` existe e que o código não depende de `package:proto_gestao_database`.
- [ ] 1.2 Atualizar `api/pubspec.yaml` para declarar `drift`, `sqlite3` e `drift_dev` diretamente e remover a dependência `proto_gestao_database`; rodar `cd api && dart pub get`; verificar `dart analyze lib` sem erros de resolução.
- [ ] 1.3 Remover `proto_gestao_database` do `pubspec.yaml` do app e rodar `flutter pub get`; verificar que `grep -R "proto_gestao_database" pubspec.yaml lib test` não retorna nada.
- [ ] 1.4 Ajustar os imports da API (~180 arquivos) para o novo caminho interno; verificar `cd api && dart analyze lib` com 0 erros.

## 2. Recuperar e adaptar a cadeia de migrations do app

- [ ] 2.1 Recuperar da `develop` os arquivos `migration_v2.dart` … `migration_v42.dart`, `migration_utils.dart` e `legacy_financial_enum_map.dart`; copiar para `api/lib/database/drift/migrations/` sem reescrever a lógica de dados; verificar presença de todos os arquivos.
- [ ] 2.2 Recuperar a `migration_v43.dart` do commit `b34031cd` (renomeia `users` → `legacy_users`, remove `user_sessions`); adaptar imports/tipos e verificar que o teste v42→v43 preserva usuários em `legacy_users`.
- [ ] 2.3 Adaptar as assinaturas de `AppDatabaseDrift` para `ApiDatabase` (ou `DatabaseConnectionUser`) e os imports antigos do app para caminhos da API, sem alterar ordem/versão; verificar `cd api && dart analyze lib/database/drift`.
- [ ] 2.4 Remover `appSchemaVersion`/`apiSchemaVersion` e deixar apenas `supportedSchemaVersion`; verificar `grep -R "appSchemaVersion\|apiSchemaVersion" api/lib` sem resultados.

## 3. Migration unificada de propriedade da API

- [ ] 3.1 Criar `migration_v44.dart` idempotente com o delta API-only: `api_user`, `api_device`, `api_session`, `api_refresh_token`, `api_pairing_code`, `idempotency_key`, `business_settings`, colunas de versão/efeitos e índices/views da API; verificar com banco novo e com banco app v43.
- [ ] 3.2 Implementar a migração de dados necessária sem perda: preservar `legacy_users`, migrar sequência de barcode do app para a tabela da API e manter tabelas antigas inertes quando não houver decisão explícita de drop; verificar contagens/valores antes/depois.
- [ ] 3.3 Implementar a ponte para banco legado da API (v1..v20): detectar schema API por `api_user`/`api_session`/`idempotency_key`, alinhar tabelas/colunas/índices ausentes de forma idempotente, gravar `user_version = 43` e seguir para `v44`; verificar banco API v20 com dados sem duplicar estruturas.
- [ ] 3.4 Ajustar `ApiDatabase.open` para detectar banco novo, app v42, app v43, API legada, unificado e futuro, rejeitando versão futura sem alterar o arquivo; verificar os cenários com SQLite real.

## 4. Matriz de testes de migração (gate de conclusão)

- [ ] 4.1 Teste de banco novo: valida `user_version = 44`, tabelas API/app, colunas e índices esperados; não basta apenas abrir.
- [ ] 4.2 Teste de banco app v42 com dados representativos (venda, OS, financeiro, `users`): valida versão final, preservação de contagens/valores e estruturas criadas.
- [ ] 4.3 Teste de banco app v43 com `legacy_users` e dados: valida preservação de `legacy_users`, dados de negócio e criação das tabelas/colunas da API.
- [ ] 4.4 Teste de banco API legado v20 com dados: valida ponte idempotente, preservação de dados, ausência de tabelas/índices duplicados e versão final 44.
- [ ] 4.5 Testes de no-op em v44, rejeição de versão futura sem alteração e backup/restore de banco v44; validar conteúdo após restore.
- [ ] 4.6 Adicionar asserts de regressão de dados em todas as migrations (contagens/valores antes/depois); verificar com `cd api && dart test test/integration/database test/unit/database`.
- [ ] 4.7 Mover/adaptar os testes de schema de `legacy_tests/app_schema` para a suíte da API; verificar que não restam testes de migração do app fora da API.

## 5. Verificar a fronteira de testes (pré-requisito)

- [ ] 5.1 Confirmar que `define-test-responsibility-boundaries`, `move-api-behavior-tests-to-api`, `rewrite-app-tests-with-mocked-api` e `remove-app-test-database-coupling` estão concluídos; registrar no change.
- [ ] 5.2 Verificar `grep -R "proto_gestao_database\|package:drift\|package:sqlite3\|ApiDatabase" test` sem resultados e que os testes de comportamento vivem em `api/test`.
- [ ] 5.3 Verificar que os testes de contrato do app usam API mockada e que a suíte do app continua verde em blocos.

## 6. Guard, docs e CI

- [ ] 6.1 Confirmar o guard ampliado de `remove-app-test-database-coupling`; verificar `bash scripts/check_api_only_app.sh` com baseline vazio e sem legados.
- [ ] 6.2 Atualizar `api/README.md`, `api/docs/definition-of-done.md`, `docs/app-api-only-inventory.md`, `AGENTS.md` e comandos de CI para `api/lib/database/drift`; verificar referências antigas.
- [ ] 6.3 Atualizar OpenAPI/docs apenas se algum caminho de banco/backup mudar; caso não mude, registrar que não houve alteração de contrato.

## 7. Verificação final e gate de conclusão

- [ ] 7.1 Rodar em blocos `flutter test test/unit` e `flutter test test/ui`; registrar contagens e falhas.
- [ ] 7.2 Rodar integração do app por domínio em blocos; registrar contagens.
- [ ] 7.3 Rodar `cd api && dart test`; registrar contagem.
- [ ] 7.4 Rodar `dart analyze lib test` no app e na API, `bash scripts/check_api_only_app.sh` e `flutter build linux --release`; registrar resultados e pendência de Windows/CI.
- [ ] 7.5 **Gate obrigatório:** confirmar que toda a matriz de migração (v42, v43, API v20, banco novo, no-op, versão futura, backup/restore) está implementada e verde; se qualquer teste de migração falhar ou for superficial, manter o change incompleto e não arquivar.
