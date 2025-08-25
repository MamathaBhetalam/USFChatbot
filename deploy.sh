#!/bin/bash

# Azure Deployment Script for USF Chatbot
# Usage: ./deploy.sh [app-name] [resource-group]

set -e

# Default values
APP_NAME=${1:-"usf-chatbot-app"}
RESOURCE_GROUP=${2:-"usf-chatbot-rg"}
LOCATION="Central US"
PLAN_NAME="usf-chatbot-plan"

echo "🚀 Starting Azure deployment for USF Chatbot..."
echo "App Name: $APP_NAME"
echo "Resource Group: $RESOURCE_GROUP"
echo "Location: $LOCATION"

# Check if Azure CLI is installed
if ! command -v az &> /dev/null; then
    echo "❌ Azure CLI is not installed. Please install it first:"
    echo "https://docs.microsoft.com/en-us/cli/azure/install-azure-cli"
    exit 1
fi

# Check if logged in to Azure
if ! az account show &> /dev/null; then
    echo "🔐 Please log in to Azure..."
    az login
fi

# Create resource group if it doesn't exist
echo "📦 Creating resource group..."
az group create --name $RESOURCE_GROUP --location "$LOCATION" --output none

# Create app service plan if it doesn't exist
echo "📋 Creating app service plan..."
az appservice plan create \
    --name $PLAN_NAME \
    --resource-group $RESOURCE_GROUP \
    --sku B1 \
    --is-linux \
    --output none

# Create web app if it doesn't exist
echo "🌐 Creating web app..."
az webapp create \
    --resource-group $RESOURCE_GROUP \
    --plan $PLAN_NAME \
    --name $APP_NAME \
    --runtime "NODE|20-lts" \
    --output none

# Configure app settings
echo "⚙️ Configuring app settings..."
az webapp config appsettings set \
    --resource-group $RESOURCE_GROUP \
    --name $APP_NAME \
    --settings \
    WEBSITE_NODE_DEFAULT_VERSION=20 \
    NODE_ENV=production \
    --output none

# Configure deployment source
echo "🔗 Configuring deployment source..."
az webapp deployment source config-local-git \
    --resource-group $RESOURCE_GROUP \
    --name $APP_NAME \
    --output none

# Get the git remote URL
GIT_REMOTE=$(az webapp deployment source show \
    --resource-group $RESOURCE_GROUP \
    --name $APP_NAME \
    --query url \
    --output tsv)

echo "📤 Deploying code..."
echo "Git remote: $GIT_REMOTE"

# Add git remote if not already added
if ! git remote | grep -q azure; then
    git remote add azure $GIT_REMOTE
fi

# Deploy
git add .
git commit -m "Deploy to Azure - $(date)"
git push azure main

echo "✅ Deployment completed!"
echo ""
echo "🌐 Your app is available at:"
echo "https://$APP_NAME.azurewebsites.net"
echo ""
echo "📊 Health check:"
echo "https://$APP_NAME.azurewebsites.net/api/health"
echo ""
echo "🔧 To configure Azure OpenAI, run:"
echo "az webapp config appsettings set --resource-group $RESOURCE_GROUP --name $APP_NAME --settings AZURE_OPENAI_API_KEY=\"your_key\" AZURE_OPENAI_ENDPOINT=\"your_endpoint\" AZURE_OPENAI_DEPLOYMENT_NAME=\"your_deployment\""
echo ""
echo "📝 To view logs:"
echo "az webapp log tail --name $APP_NAME --resource-group $RESOURCE_GROUP" 