# Cloudflare Setup Prompt for Bobo News

## Project Overview
Setup Cloudflare infrastructure for Bobo News to support image storage, processing, and edge deployment.

## Phase 1: Account & Access Setup

### 1.1 Cloudflare Account
- [ ] Create Cloudflare account if not existing
- [ ] Enable billing on account

### 1.2 Dashboard Access
- [ ] Access Cloudflare dashboard at cloudflare.com
- [ ] Create new account if needed

## Phase 2: Resource Setup

### 2.1 R2 Object Storage
- [ ] Navigate to R2 in Cloudflare dashboard
- [ ] Click "Create Bucket"
- [ ] Bucket name: `bobo-news-images`
- [ ] Configure:
  - Access Type: "Read/Write" (for worker uploads)
  - Location: "EWR" (Europe West)
  - Storage Class: "Standard"
- [ ] Save

### 2.2 Workers (Reserved CPU)
- [ ] Navigate to Workers in Cloudflare dashboard
- [ ] Create new Worker named `bobo-news-worker`
- [ ] Set up:
  - `src/index.worker.ts` (primary worker)
  - `src/scripts/ingest.ts` (ingestion logic)
  - `src/scripts/cluster.ts` (clustering logic)
  - `src/scripts/draft.ts` (draft generation)
  - `src/scripts/publish.ts` (publishing logic)

### 2.3 Pages Hosting
- [ ] Navigate to Pages in Cloudflare dashboard
- [ ] Create new project `bobo-news-web`
- [ ] Connect GitHub repository:
  - Repository: `enamont94/bobo-news.com`
  - Branch: `main`
  - Build command: `npm run build`
  - Output directory: `dist`

## Phase 3: Environment Variables

### 3.1 R2 Configuration
```bash
# R2 Storage Credentials
CLOUDFLARE_ACCOUNT_ID="YOUR_ACCOUNT_ID"
CLOUDFLARE_R2_ACCESS_KEY_ID="YOUR_ACCESS_KEY_ID"
CLOUDFLARE_R2_SECRET_ACCESS_KEY="YOUR_SECRET_ACCESS_KEY"
CLOUDFLARE_R2_BUCKET="bobo-news-images"

# R2 Public URL (if needed)
CLOUDFLARE_R2_PUBLIC_URL="https://XXXX.r2.cloudflarestorage.com"
```

### 3.2 Worker Configuration
```bash
# API Authentication
ADMIN_SECRET="STRONG_RANDOM_SECRET"

# Worker Communication
BOBONEWS_API_URL="https://your-worker.workers.dev"
VITE_BOBONEWS_API_URL="https://your-worker.workers.dev"
NEXT_PUBLIC_BOBONEWS_API_URL="https://your-worker.workers.dev"

# Application Configuration
NEXT_PUBLIC_SITE_URL="https://bobo-news.com"
NODE_ENV="production"
```

## Phase 4: Worker Code Setup

### 4.1 Environment Setup
Create `/workers/code/` directory structure:
```
workers/
├── src/
│   ├── index.worker.ts              # Primary worker entry point
│   ├── scripts/
│   │   ├── ingest.ts              # RSS ingestion
│   │   ├── cluster.ts              # Article clustering
│   │   ├── draft.ts                # Draft generation
│   │   └── publish.ts              # Publishing
│   ├── types/
│   │   ├── articles.d.ts           # Article types
│   │   ├── workers.d.ts             # Worker types
│   │   └── common.d.ts              # Common types
│   └── utils/
│       ├── storage.ts              # R2 storage utils
│       ├── validation.ts           # Validation utils
│       └── scoring.ts               # Scoring logic
└── package.json
```

### 4.2 Key Endpoints
```typescript
// src/index.worker.ts
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    
    // API endpoints
    if (url.pathname === '/articles') {
      return handleArticlesRequest(request, env);
    }
    if (url.pathname.startsWith('/articles/')) {
      return handleArticleDetail(request, env);
    }
    if (url.pathname === '/drafts') {
      return handleDrafts(env);
    }
    if (url.pathname.startsWith('/drafts/')) {
      return handleDraftDetail(request, env);
    }
    if (url.pathname === '/clusters') {
      return handleClusters(env);
    }
    if (url.pathname === '/ingest/status') {
      return new Response(JSON.stringify({ status: 'ready' }));
    }
    if (url.pathname === '/cluster/status') {
      return new Response(JSON.stringify({ status: 'ready' }));
    }
    if (url.pathname === '/draft/status') {
      return new Response(JSON.stringify({ status: 'ready' }));
    }
    if (url.pathname === '/publish/status') {
      return new Response(JSON.stringify({ status: 'ready' }));
    }
    
    // Admin mutations
    if (request.method === 'POST' && url.pathname === '/publish') {
      return handlePublish(request, env);
    }
    if (request.method === 'POST' && url.pathname.startsWith('/draft?')) {
      return handleDraftGeneration(request, env);
    }
    
    return new Response('Not Found', { status: 404 });
  }
};
```

## Phase 5: Application Configuration

### 5.1 Environment Setup
Update `/apps/web/.env.local`:
```bash
# Cloudflare Configuration
NEXT_PUBLIC_BOBONEWS_API_URL="https://your-worker.workers.dev"
VITE_BOBONEWS_API_URL="https://your-worker.workers.dev"
NEXT_PUBLIC_SITE_URL="https://bobo-news.com"

# Admin Authentication
ADMIN_SECRET="STRONG_RANDOM_SECRET_HERE"

# App Configuration
NODE_ENV="development"
```

### 5.2 Cloudflare Pages Settings
Configure in Cloudflare Pages dashboard:
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**: Set from Phase 3
- **Build Packing**: Enabled
- **Progressive Loading**: Enabled

## Phase 6: Security Setup

### 6.1 R2 Access Control
- [ ] Configure R2 bucket policies
- [ ] Set up specific IAM policies for worker
- [ ] Enable CORS for web access
- [ ] Configure lifecycle rules for storage

### 6.2 Worker Authentication
- [ ] Implement API key authentication
- [ ] Add rate limiting
- [ ] Set up request validation
- [ ] Configure CORS headers

### 6.3 Environment Security
```bash
# Production Environment
NODE_ENV="production"

# Secure Secrets (use Cloudflare secrets management)
ADMIN_SECRET="strong-secret-from-cf-secrets"
```

## Phase 7: Deployment & Testing

### 7.1 Deployment Checklist
- [ ] Deploy Workers
- [ ] Deploy Pages
- [ ] Configure domain
- [ ] Set up SSL certificates
- [ ] Configure DNS

### 7.2 Testing Commands
```bash
# Test worker connectivity
curl "https://your-worker.workers.dev/articles"

# Test Pages deployment
curl "https://bobo-news.com/api/test"

# Check R2 bucket
curl "https://XXXX.r2.cloudflarestorage.com/bobo-news-images"

# Local development
npm run dev
```

### 7.3 Health Checks
Create health check script:
```typescript
// src/health.ts
export async function healthCheck(env: Env) {
  const checks = {
    r2: await checkR2Connection(env),
    worker: await checkWorkerStatus(env),
    pages: await checkPagesStatus(),
  };
  
  const healthy = Object.values(checks).every(check => check.ok);
  
  return new Response(JSON.stringify({
    status: healthy ? 'healthy' : 'unhealthy',
    checks,
    timestamp: new Date().toISOString(),
  }), {
    status: healthy ? 200 : 503,
    headers: { 'Content-Type': 'application/json' }
  });
}
```

## Phase 8: Monitoring & Maintenance

### 8.1 Monitoring Setup
- [ ] Set up Cloudflare Analytics
- [ ] Configure monitoring dashboards
- [ ] Set up alerts for failures
- [ ] Monitor R2 storage usage

### 8.2 Maintenance Tasks
```bash
# Regular maintenance
curl "https://your-worker.workers.dev/health"

# Backup R2 data
cf r2 cp bobo-news-images backup/

# Update workers
cf worker update bobo-news-worker

# Purge Pages cache
cf pages purge --site bobo-news-web
```

## Phase 9: CI/CD Pipeline

### 9.1 GitHub Actions
Create `.github/workflows/` with:
- **Deploy Workers**: Trigger on main branch push
- **Deploy Pages**: Trigger on main branch push
- **Security Scan**: Trigger on PR
- **Test**: Trigger on PR

### 9.2 Workflow Example
```yaml
# .github/workflows/deploy.yml
name: Deploy to Cloudflare

on:
  push:
    branches: [main]

jobs:
  deploy-workers:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy Workers
        run: |
          cf install
          cf worker deploy workers/src/index.worker.ts
  
  deploy-pages:
    runs-on: ubuntu-latest
    needs: deploy-workers
    steps:
      - uses: actions/checkout@v3
      - name: Deploy Pages
        run: |
          cf install
          cf pages deploy
```

## Important Notes

1. **Security**: Never commit secrets to git
2. **Testing**: Always test in staging before production
3. **Monitoring**: Set up comprehensive monitoring
4. **Backup**: Regular backups of R2 storage
5. **Scalability**: Plan for growth in traffic and storage

## Troubleshooting

### Common Issues
1. **R2 Connection Failed**
   - Check bucket permissions
   - Verify credentials
   - Ensure R2 service is running

2. **Worker Timeout**
   - Increase timeout settings
   - Optimize code for performance
   - Check resource limits

3. **Pages Deployment Failed**
   - Check build logs
   - Verify output directory
   - Ensure all dependencies installed

### Debug Commands
```bash
# Check worker status
cf worker tail bobo-news-worker

# Check R2 bucket
cf r2 ls bobo-news-images

# Check Pages build logs
cf pages build --site bobo-news-web
```

## Conclusion

This Cloudflare setup provides:
- Secure R2 storage for images
- Fast edge workers for API logic
- Automatic Pages deployment
- Comprehensive monitoring and testing
- Scalable infrastructure for growth

Follow this prompt step by step and refer to Cloudflare documentation for specific configuration details. The setup time will depend on your existing infrastructure and team experience with Cloudflare services.