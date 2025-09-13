# Deployment Guide

## Overview

This application supports multiple deployment environments with automated CI/CD pipelines:

- **Staging**: Automatic deployment from `develop` branch
- **Production**: Automatic deployment from `main` branch or version tags
- **Manual**: On-demand deployment via GitHub Actions

## Deployment Environments

### Staging Environment
- **Trigger**: Push to `develop` branch
- **URL**: `https://staging.your-domain.com`
- **Purpose**: Testing and validation before production
- **Security**: Reduced security constraints for testing

### Production Environment  
- **Trigger**: Push to `main` branch or version tags (`v*`)
- **URL**: `https://your-domain.com`
- **Purpose**: Live application for end users
- **Security**: Full security hardening enabled

## CI/CD Pipeline

### Quality Gates
1. **Code Quality**
   - TypeScript type checking
   - ESLint with security rules
   - Dependency vulnerability scanning
   - License compliance check

2. **Testing**
   - Unit tests with 30% coverage minimum
   - Integration tests
   - E2E tests across multiple browsers (Chrome, Firefox, Safari)
   - Security-focused tests

3. **Security Validation**
   - CodeQL static analysis
   - Semgrep security scanning
   - OWASP dependency check
   - Build artifact security scan

4. **Performance Validation**
   - Lighthouse CI performance testing
   - Bundle size analysis (2MB limit)
   - Load time validation

## Deployment Process

### Automated Deployment
```yaml
# Main branch -> Production
git push origin main

# Develop branch -> Staging  
git push origin develop

# Version tag -> Production
git tag v1.0.0
git push origin v1.0.0
```

### Manual Deployment
1. Go to GitHub Actions
2. Select "Deployment" workflow
3. Click "Run workflow"
4. Choose environment (staging/production)
5. Click "Run workflow"

## Security Features

### Pre-Deployment Security
- Dependency vulnerability scanning
- License compliance validation
- Static code analysis (CodeQL + Semgrep)
- Build artifact security scanning
- Secrets detection

### Production Security Headers
```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com https://*.supabase.co
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
```

### Runtime Security
- Rate limiting (3 auth attempts/30min, 100 API requests/min)
- Input validation with XSS/SQL injection protection
- Session security with 2-hour TTL
- Real-time security monitoring and alerting

## Environment Configuration

### Required Environment Variables
```bash
# Supabase Configuration
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

# Optional: Analytics & Monitoring
VITE_ANALYTICS_ID=your_analytics_id
```

### Build Configuration
```bash
# Production Build
NODE_ENV=production npm run build

# Development Build  
NODE_ENV=development npm run dev
```

## Monitoring & Alerting

### Health Checks
- Application health endpoint
- Database connectivity check
- External service dependencies
- Security system status

### Performance Monitoring
- Lighthouse CI scores (80%+ required)
- Bundle size monitoring (2MB limit)
- Load time tracking
- Core Web Vitals

### Security Monitoring
- Failed authentication attempts
- Rate limiting violations
- Suspicious activity detection
- Security incident tracking

## Rollback Procedures

### Automated Rollback
If deployment health checks fail, the system automatically:
1. Stops the deployment process
2. Maintains previous version
3. Triggers alert notifications
4. Logs incident for investigation

### Manual Rollback
```bash
# Rollback to previous version
git revert <commit-hash>
git push origin main

# Rollback to specific version
git checkout <previous-version-tag>
git tag v1.0.1-hotfix
git push origin v1.0.1-hotfix
```

## Troubleshooting

### Common Issues

#### Build Failures
```bash
# Check build logs
npm run build

# Type check issues
npx tsc --noEmit

# Dependency issues
npm ci
```

#### Test Failures
```bash
# Run tests locally
npm test

# Run specific test suite
npx vitest run src/test/Auth.test.tsx

# Run E2E tests
npx playwright test
```

#### Security Scan Failures
```bash
# Check vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix

# Check for high/critical issues
npm audit --audit-level high
```

### Deployment Failures

#### Pre-deployment Failures
- Check security scan results
- Verify all tests pass
- Ensure coverage meets threshold
- Review code quality issues

#### Deployment Failures
- Check environment variables
- Verify build artifacts
- Review deployment logs
- Validate health checks

#### Post-deployment Issues
- Monitor application logs
- Check health endpoints
- Review security alerts
- Validate user access

## Best Practices

### Code Quality
- Maintain 30%+ test coverage
- Follow TypeScript strict mode
- Use semantic commit messages
- Regular dependency updates

### Security
- Regular security audits
- Immediate patching of critical vulnerabilities
- Monitoring security metrics
- Incident response procedures

### Performance
- Bundle size optimization
- Image optimization
- Code splitting
- Caching strategies

### Monitoring
- Set up alerts for critical metrics
- Regular security scans
- Performance monitoring
- User experience tracking