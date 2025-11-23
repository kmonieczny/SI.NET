FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS base
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["WebApi/WebApi.csproj", "WebApi/"]
RUN dotnet restore "./WebApi/WebApi.csproj"
COPY . .
WORKDIR "/src/WebApi"
RUN dotnet build "./WebApi.csproj" -c ${BUILD_CONFIGURATION} -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./WebApi.csproj" -c ${BUILD_CONFIGURATION} -o /app/publish /p:UseAppHost=false

# runtime image
FROM base AS final
# build args will be provided by docker-compose (or docker build --build-arg ...)
ARG BLOCKCHAIN_INFURAURL
ARG BLOCKCHAIN_PRIVATEKEY
ARG BLOCKCHAIN_CONTRACTADDRESS

# set runtime env vars from build args (these will be in image environment)
ENV Blockchain__InfuraUrl=${BLOCKCHAIN_INFURAURL}
ENV Blockchain__PrivateKey=${BLOCKCHAIN_PRIVATEKEY}
ENV Blockchain__ContractAddress=${BLOCKCHAIN_CONTRACTADDRESS}

WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "WebApi.dll"]