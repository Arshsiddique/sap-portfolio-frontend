# ══════════════════════════════════════════════════════════════════════════════
# STAGE 1: BUILD
# Use Node.js 18 on lightweight Alpine Linux as the base image for building
# ══════════════════════════════════════════════════════════════════════════════
FROM node:24-alpine AS builder

# Install the 'unzip' command-line tool (not included in Alpine by default)
# --no-cache means don't store the package index locally (keeps image small)
RUN apk add --no-cache unzip

# Set /app as the working directory inside the container
# All following commands will run from this directory
WORKDIR /app

# Copy the zip file from your local machine into the container's /app directory
# The zip must be named exactly: sap_portfolio_frontend.zip
COPY sap_portfolio_frontend.zip .

# Three commands chained with && (runs as a single layer for smaller image size):
# 1. Unzip the project into a temp folder /tmp/project
# 2. Move all contents from inside that folder into /app
#    (ls /tmp/project gives the top-level folder name inside the zip)
# 3. Clean up the temp folder and the zip file to save space
RUN unzip sap_portfolio_frontend.zip -d /tmp/project && \
    cp -r /tmp/project/$(ls /tmp/project)/. /app && \
    rm -rf /tmp/project sap_portfolio_frontend.zip

# Read package.json and install all npm dependencies listed there
# This creates the node_modules folder inside /app
RUN npm install

# Run the build script defined in package.json ("react-scripts build")
# This compiles the React app into static files inside /app/build folder
RUN npm run build


# ══════════════════════════════════════════════════════════════════════════════
# STAGE 2: SERVE
# Start fresh with a clean Node.js 18 Alpine image (no source code or deps)
# Only the compiled /build output is carried over from Stage 1
# This keeps the final image small and secure
# ══════════════════════════════════════════════════════════════════════════════
FROM node:24-alpine

# Set /app as the working directory for the serve stage as well
WORKDIR /app

# Install 'serve' globally — a lightweight static file server by Vercel
# This is what will actually host the React app inside the container
RUN npm install -g serve

# Copy only the compiled build output from Stage 1 (the builder)
# Nothing else (no source code, no node_modules) comes into this final image
COPY --from=builder /app/build ./build

# Tell Docker that this container will listen on port 3000 at runtime
# This is just documentation — you still need -p 3000:3000 when running
EXPOSE 3000

# The command that runs when the container starts:
# serve      → runs the static file server
# -s         → enables Single Page App mode (React Router deep links work)
# build      → serves files from the ./build folder
# -l 3000    → listens on port 3000
CMD ["serve", "-s", "build", "-l", "3000"]
