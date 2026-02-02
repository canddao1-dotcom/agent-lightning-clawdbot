FROM node:20-slim
# Include Python for bridge
RUN apt-get update && apt-get install -y python3 python3-pip && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
EXPOSE 3456
CMD ["node", "src/server.js", "--port", "3456"]
