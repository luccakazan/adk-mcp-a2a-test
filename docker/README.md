# Docker Setup - Guia Didático

## 📦 Estrutura

```
docker/
├── Dockerfile.host         # Host Agent (Orquestrador)
├── Dockerfile.notion       # Notion Agent (Worker)
├── Dockerfile.elevenlabs   # ElevenLabs Agent (Worker)
├── Dockerfile.ui           # Streamlit UI (Frontend)
└── .dockerignore           # Arquivos ignorados no build
```

## 🎯 O que cada Dockerfile faz?

### Multi-stage Builds (Pro tip!)
Cada Dockerfile usa 2 estágios:
1. **Builder**: Instala dependências e bibliotecas (pesado)
2. **Runtime**: Copia apenas o necessário (imagem enxuta)

**Por quê?** Reduz tamanho da imagem de ~2GB para ~400MB. Importante para Cloud Run (cobrado por tempo AND tamanho).

### Segurança Implementada
- ✅ Usuário não-root (`appuser`)
- ✅ `PYTHONUNBUFFERED` e `PYTHONDONTWRITEBYTECODE`
- ✅ Health checks para Cloud Run
- ✅ Variáveis de ambiente configuráveis

## 🚀 Testando Localmente

### Pré-requisito
```bash
# Instalar Docker Desktop (macOS)
# ou via Homebrew
brew install docker
```

### Setup
```bash
# 1. Criar arquivo .env com suas credenciais
cp .env.example .env
# Edite .env com suas chaves reais

# 2. Build de todas as imagens
docker-compose build

# 3. Iniciar todos os serviços
docker-compose up

# Output esperado:
# - Host Agent: http://localhost:8001
# - Notion Agent: http://localhost:8002
# - ElevenLabs Agent: http://localhost:8003
# - Streamlit UI: http://localhost:8000
```

### Testando a Saúde dos Services
```bash
# Health check do Host Agent
curl http://localhost:8001/health

# Ver logs de um serviço
docker-compose logs host-agent -f

# Ver logs de todos
docker-compose logs -f

# Parar tudo
docker-compose down
```

## 🔧 Variáveis de Ambiente

O `docker-compose.yml` usa `.env` para:
- `GOOGLE_API_KEY`
- `NOTION_API_KEY`
- `ELEVENLABS_API_KEY`
- URLs internas (host-agent, notion-agent, elevenlabs-agent)

⚠️ **Importante**: Em produção (Cloud Run), essas vêm de **Secret Manager**, não de `.env`.

## 📝 Próximos Passos

1. ✅ Dockerfiles criados
2. ✅ docker-compose para teste local
3. 🔜 Testar localmente (docker-compose up)
4. 🔜 Setup no GCP (Cloud Run)
5. 🔜 CI/CD com Cloud Build

## 💡 Lições Importantes

### Por quê em containers?
- **Portabilidade**: Funciona igual no seu Mac, no Linux do colega, ou no Cloud
- **Isolamento**: APIs e variáveis de cada service isoladas
- **Reprodutibilidade**: Mesma imagem=mesmo comportamento

### Por quê docker-compose?
- **Orquestração local**: Simula a produção sem Cloud Run
- **Networking**: Os containers conseguem conversar (host-agent → notion-agent)
- **Debugging**: Fácil ver logs e testar alterações

---

**Próximo passo:** Você rodou `docker-compose up` e testou? Qual foi o resultado?
