# Azure Deployment Guide for USF Chatbot

## Prerequisites

1. **Azure Account**: You need an active Azure subscription
2. **Azure CLI**: Install Azure CLI for deployment
3. **Git**: For source control management
4. **Node.js**: For local development and testing

## Step 1: Prepare Your Application

### Environment Variables Setup

Create a `.env` file in your project root with the following variables:

```env
# Azure OpenAI Configuration
AZURE_OPENAI_API_KEY=your_azure_openai_api_key
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
AZURE_OPENAI_DEPLOYMENT_NAME=your_deployment_name
AZURE_OPENAI_API_VERSION=2024-02-15-preview

# Optional: Custom port (Azure will set PORT automatically)
PORT=8080
```

### Test Locally First

```bash
# Install dependencies
npm install

# Test locally
npm start

# Verify the app works at http://localhost:8080
```

## Step 2: Deploy to Azure App Service

### Option A: Using Azure CLI

1. **Login to Azure**:
   ```bash
   az login
   ```

2. **Create a Resource Group** (if you don't have one):
   ```bash
   az group create --name usf-chatbot-rg --location "Central US"
   ```

3. **Create an App Service Plan**:
   ```bash
   az appservice plan create --name usf-chatbot-plan --resource-group usf-chatbot-rg --sku B1 --is-linux
   ```

4. **Create the Web App**:
   ```bash
   az webapp create --resource-group usf-chatbot-rg --plan usf-chatbot-plan --name your-app-name --runtime "NODE|20-lts"
   ```

5. **Configure Environment Variables**:
   ```bash
   az webapp config appsettings set --resource-group usf-chatbot-rg --name your-app-name --settings \
     AZURE_OPENAI_API_KEY="your_azure_openai_api_key" \
     AZURE_OPENAI_ENDPOINT="https://your-resource.openai.azure.com" \
     AZURE_OPENAI_DEPLOYMENT_NAME="your_deployment_name" \
     AZURE_OPENAI_API_VERSION="2024-02-15-preview"
   ```

6. **Deploy Your Code**:
   ```bash
   az webapp deployment source config-local-git --resource-group usf-chatbot-rg --name your-app-name
   git add .
   git commit -m "Deploy to Azure"
   git push azure main
   ```

### Option B: Using Azure Portal

1. Go to [Azure Portal](https://portal.azure.com)
2. Create a new "Web App"
3. Choose "Node.js 20 LTS" as runtime
4. Configure your app settings with environment variables
5. Deploy using Git, GitHub, or ZIP upload

### Option C: Using GitHub Actions

Create `.github/workflows/azure-deploy.yml`:

```yaml
name: Deploy to Azure
on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    
    - name: Set up Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '20'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Deploy to Azure Web App
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'your-app-name'
        publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
```

## Step 3: Configure Azure OpenAI (Required for AI Features)

1. **Create Azure OpenAI Resource**:
   - Go to Azure Portal
   - Create "Azure OpenAI" resource
   - Choose your region and pricing tier

2. **Deploy a Model**:
   - Go to your Azure OpenAI resource
   - Navigate to "Model deployments"
   - Deploy GPT-4 or GPT-3.5-turbo model
   - Note the deployment name

3. **Get API Key and Endpoint**:
   - Go to "Keys and Endpoint" in your Azure OpenAI resource
   - Copy the endpoint URL and key

4. **Update App Settings**:
   ```bash
   az webapp config appsettings set --resource-group usf-chatbot-rg --name your-app-name --settings \
     AZURE_OPENAI_API_KEY="your_key" \
     AZURE_OPENAI_ENDPOINT="https://your-resource.openai.azure.com" \
     AZURE_OPENAI_DEPLOYMENT_NAME="your_deployment_name"
   ```

## Step 4: Verify Deployment

1. **Check Health Endpoint**:
   ```
   https://your-app-name.azurewebsites.net/api/health
   ```

2. **Test Chat Endpoint**:
   ```
   https://your-app-name.azurewebsites.net/api/chat
   ```

3. **Access the Frontend**:
   ```
   https://your-app-name.azurewebsites.net
   ```

## Troubleshooting

### Common Issues

1. **App Not Starting**:
   - Check logs: `az webapp log tail --name your-app-name --resource-group usf-chatbot-rg`
   - Verify PORT environment variable is set
   - Ensure all dependencies are in package.json

2. **Environment Variables Not Working**:
   - Verify app settings in Azure Portal
   - Restart the app after changing settings
   - Check for typos in variable names

3. **Azure OpenAI Connection Issues**:
   - Verify API key and endpoint are correct
   - Check if the model deployment exists
   - Ensure proper permissions on Azure OpenAI resource

4. **CORS Issues**:
   - The app is configured to allow all origins
   - If issues persist, check Azure App Service CORS settings

### Logs and Monitoring

```bash
# View real-time logs
az webapp log tail --name your-app-name --resource-group usf-chatbot-rg

# Download logs
az webapp log download --name your-app-name --resource-group usf-chatbot-rg

# Check app status
az webapp show --name your-app-name --resource-group usf-chatbot-rg
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` files to source control
2. **API Keys**: Use Azure Key Vault for sensitive data in production
3. **HTTPS**: Azure App Service provides HTTPS by default
4. **CORS**: Configure CORS properly for production use

## Cost Optimization

1. **App Service Plan**: Start with B1 (Basic) for testing, scale as needed
2. **Azure OpenAI**: Choose appropriate pricing tier based on usage
3. **Monitoring**: Use Azure Application Insights for monitoring

## Next Steps

1. **Custom Domain**: Configure custom domain in Azure App Service
2. **SSL Certificate**: Azure provides free SSL certificates
3. **Scaling**: Configure auto-scaling rules based on traffic
4. **Monitoring**: Set up Azure Application Insights for monitoring

## Support

- **Azure Documentation**: [Azure App Service Docs](https://docs.microsoft.com/en-us/azure/app-service/)
- **Node.js on Azure**: [Node.js Azure Documentation](https://docs.microsoft.com/en-us/azure/app-service/configure-language-nodejs)
- **Azure OpenAI**: [Azure OpenAI Documentation](https://docs.microsoft.com/en-us/azure/cognitive-services/openai/) 