# USF Bulls Assistant - AI Chatbot

A modern, AI-powered chatbot for the University of South Florida (USF) that provides information about admissions, academics, campus life, and student services.

## 🚀 Features

- **AI-Powered Responses**: Uses Azure OpenAI for intelligent, contextual responses
- **Dynamic Button Suggestions**: AI-generated follow-up questions based on conversation context
- **Session Management**: Maintains conversation history and context
- **Modern UI**: Responsive design with USF branding
- **Real-time Chat**: Interactive chat interface with typing indicators
- **Knowledge Base Integration**: Access to USF-specific information
- **Azure Deployment Ready**: Optimized for Azure App Service deployment

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **AI**: Azure OpenAI (GPT-4/GPT-3.5 but i have used gpt-35-turbo)
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Deployment**: Azure App Service
- **Security**: Helmet, CORS, Rate Limiting

## 📋 Prerequisites

- Node.js 18+ 
- Azure subscription
- Azure OpenAI resource (for AI features)
- Git

## 🚀 Quick Start

### Local Development

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd usfchatbot
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables** (optional for local testing):
   Create a `.env` file:
   ```env
   AZURE_OPENAI_API_KEY=your_azure_openai_api_key
   AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
   AZURE_OPENAI_DEPLOYMENT_NAME=your_deployment_name
   AZURE_OPENAI_API_VERSION=2024-02-15-preview
   PORT=8080
   ```

4. **Start the development server**:
   ```bash
   npm start
   ```

5. **Open your browser**:
   Navigate to `http://localhost:8080`

### Azure Deployment

#### Option 1: Automated Deployment Script

1. **Make the script executable**:
   ```bash
   chmod +x deploy.sh
   ```

2. **Run the deployment script**:
   ```bash
   ./deploy.sh [app-name] [resource-group]
   ```

#### Option 2: Manual Azure CLI Deployment

1. **Login to Azure**:
   ```bash
   az login
   ```

2. **Create resources**:
   ```bash
   # Create resource group
   az group create --name usf-chatbot-rg --location "Central US"
   
   # Create app service plan
   az appservice plan create --name usf-chatbot-plan --resource-group usf-chatbot-rg --sku B1 --is-linux
   
   # Create web app
   az webapp create --resource-group usf-chatbot-rg --plan usf-chatbot-plan --name your-app-name --runtime "NODE|20-lts"
   ```

3. **Configure environment variables**:
   ```bash
   az webapp config appsettings set --resource-group usf-chatbot-rg --name your-app-name --settings \
     AZURE_OPENAI_API_KEY="your_azure_openai_api_key" \
     AZURE_OPENAI_ENDPOINT="https://your-resource.openai.azure.com" \
     AZURE_OPENAI_DEPLOYMENT_NAME="your_deployment_name" \
     AZURE_OPENAI_API_VERSION="2024-02-15-preview"
   ```

4. **Deploy the code**:
   ```bash
   az webapp deployment source config-local-git --resource-group usf-chatbot-rg --name your-app-name
   git remote add azure <git-url-from-previous-command>
   git push azure main
   ```

#### Option 3: Azure Portal Deployment

1. Go to [Azure Portal](https://portal.azure.com)
2. Create a new "Web App"
3. Choose "Node.js 20 LTS" as runtime
4. Configure app settings with environment variables
5. Deploy using Git, GitHub, or ZIP upload

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `AZURE_OPENAI_API_KEY` | Your Azure OpenAI API key | Yes (for AI features) |
| `AZURE_OPENAI_ENDPOINT` | Your Azure OpenAI endpoint URL | Yes (for AI features) |
| `AZURE_OPENAI_DEPLOYMENT_NAME` | Your model deployment name | Yes (for AI features) |
| `AZURE_OPENAI_API_VERSION` | API version (default: 2024-02-15-preview) | No |
| `PORT` | Server port (default: 8080) | No |

### Azure OpenAI Setup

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

## 🧪 Testing

### Health Check
```bash
curl https://your-app-name.azurewebsites.net/api/health
```

### Chat API Test
```bash
curl -X POST https://your-app-name.azurewebsites.net/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello", "sessionId": "test-session"}'
```

## 🔍 Troubleshooting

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

## 📁 Project Structure

```
usfchatbot/
├── server.js              # Main Express server
├── index.html             # Frontend interface
├── package.json           # Dependencies and scripts
├── Dockerfile             # Docker configuration
├── web.config             # Azure App Service config
├── deploy.sh              # Automated deployment script
├── AZURE_DEPLOYMENT.md    # Detailed deployment guide
└── README.md              # This file
```

## 🔒 Security

- **HTTPS**: Azure App Service provides HTTPS by default
- **CORS**: Configured to allow all origins (customize for production)
- **Rate Limiting**: Implemented to prevent abuse
- **Security Headers**: Helmet.js for security headers
- **Environment Variables**: Sensitive data stored in environment variables

## 💰 Cost Optimization

- **App Service Plan**: Start with B1 (Basic) for testing
- **Azure OpenAI**: Choose appropriate pricing tier based on usage
- **Monitoring**: Use Azure Application Insights for monitoring

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

- **Azure Documentation**: [Azure App Service Docs](https://docs.microsoft.com/en-us/azure/app-service/)
- **Node.js on Azure**: [Node.js Azure Documentation](https://docs.microsoft.com/en-us/azure/app-service/configure-language-nodejs)
- **Azure OpenAI**: [Azure OpenAI Documentation](https://docs.microsoft.com/en-us/azure/cognitive-services/openai/)

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Made with ❤️ for USF Bulls! 🐂** 