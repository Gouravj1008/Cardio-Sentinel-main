#!/bin/bash
# CardioSentinel Wearable Mobile App - APK Build Automation Script
# Platform: macOS, Linux
# Purpose: Automate APK building with error handling and progress reporting

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Default values
METHOD="eas"
SKIP_INSTALL=false
NO_CLEAN=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -m|--method)
            METHOD="$2"
            shift 2
            ;;
        --skip-install)
            SKIP_INSTALL=true
            shift
            ;;
        --no-clean)
            NO_CLEAN=true
            shift
            ;;
        --help|-h)
            show_help
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            show_help
            exit 1
            ;;
    esac
done

# Functions
show_help() {
    cat << EOF
CardioSentinel Mobile App - APK Builder

USAGE: ./build-apk.sh [OPTIONS]

OPTIONS:
  -m, --method <eas|local>
      eas     - Use Expo cloud build (default, recommended)
      local   - Local build with Android Studio requirements

  --skip-install
      Skip npm install step if dependencies already installed

  --no-clean
      Skip cleaning gradle/build caches

  -h, --help
      Show this help message

EXAMPLES:
  # Build with EAS (default)
  ./build-apk.sh

  # Local build without npm install
  ./build-apk.sh --method local --skip-install

REQUIRES:
  - Node.js 14+ and npm
  - Expo CLI: npm install -g expo-cli
  - For EAS: npm install -g eas-cli (and eas login)
  - For local: Android SDK or Android Studio

EXIT CODES:
  0 = Success
  1 = Missing prerequisites
  2 = Build failed
  3 = User cancelled

EOF
}

write_title() {
    echo ""
    echo -e "${CYAN}╔════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║ $1${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════╝${NC}"
    echo ""
}

write_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

write_error() {
    echo -e "${RED}✗ $1${NC}"
}

write_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

write_step() {
    echo -e "${CYAN}[$1] $2${NC}"
}

# Validate method
if [[ ! "$METHOD" =~ ^(eas|local)$ ]]; then
    write_error "Invalid method: $METHOD"
    show_help
    exit 1
fi

# Main script start
write_title "CardioSentinel Mobile App - APK Builder"

# Step 1: Verify prerequisites
write_step "1/6" "Verifying prerequisites..."

MISSING_PREREQS=()

for cmd in node npm expo; do
    if ! command -v "$cmd" &> /dev/null; then
        MISSING_PREREQS+=("$cmd")
    fi
done

if [[ "$METHOD" == "eas" ]]; then
    if ! command -v eas &> /dev/null; then
        MISSING_PREREQS+=("eas")
    fi
fi

if [ ${#MISSING_PREREQS[@]} -gt 0 ]; then
    write_error "Missing prerequisites:"
    for prereq in "${MISSING_PREREQS[@]}"; do
        echo -e "${RED}  - $prereq${NC}"
    done
    write_info "Install instructions: See APK_BUILD_GUIDE.md"
    exit 1
fi

write_success "All prerequisites found"

# Step 2: Verify project structure
write_step "2/6" "Verifying project structure..."

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REQUIRED_FILES=(
    "app.json"
    "package.json"
    "App.js"
    "src/context/WearableContext.js"
)

for file in "${REQUIRED_FILES[@]}"; do
    if [ ! -f "$PROJECT_ROOT/$file" ]; then
        write_error "Missing file: $file"
        echo -e "${RED}Expected location: $PROJECT_ROOT/$file${NC}"
        exit 1
    fi
done

write_success "Project structure valid"

# Step 3: Install dependencies
write_step "3/6" "Installing dependencies..."

if [ "$SKIP_INSTALL" = true ]; then
    write_info "Skipping npm install (--skip-install was set)"
else
    cd "$PROJECT_ROOT"
    
    write_info "Running: npm install"
    START_TIME=$(date +%s)
    
    npm install 2>&1 | grep -E "(added|found|up to date|warn|error)" || true
    
    if [ $? -ne 0 ]; then
        write_error "npm install failed"
        exit 2
    fi
    
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))
    write_success "npm install completed in ${DURATION}s"
fi

# EAS Build Method
if [ "$METHOD" = "eas" ]; then
    write_step "4/6" "Verifying EAS login..."
    
    if ! eas whoami &> /dev/null; then
        write_error "Not logged into EAS"
        write_info "Run: eas login"
        write_info "Then restart this script"
        exit 1
    fi
    
    EAS_USER=$(eas whoami 2>&1 | grep -oE '[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+' | head -1)
    write_success "Logged into EAS: ${EAS_USER:-authenticated}"
    
    write_step "5/6" "Building APK with EAS..."
    write_info "This may take several minutes..."
    
    cd "$PROJECT_ROOT"
    
    START_TIME=$(date +%s)
    
    # Run EAS build
    if ! eas build --platform android --local; then
        write_error "EAS build failed"
        exit 2
    fi
    
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))
    
    write_success "APK build completed in ${DURATION}s"
    write_step "6/6" "Build process completed!"
    
    echo ""
    write_success "APK has been built successfully!"
    write_info "Your APK has been built!"
    write_info "Download location: Expo Dashboard > Builds"
    write_info "Visit: https://expo.dev/builds"
    
    echo ""
    write_info "Next steps:"
    echo "  1. Download APK from Expo Dashboard"
    echo "  2. Transfer to Android device"
    echo "  3. Install: adb install <apk-file>"
    
    exit 0
fi

# Local Build Method
if [ "$METHOD" = "local" ]; then
    write_step "4/6" "Generating native Android project..."
    
    cd "$PROJECT_ROOT"
    
    # Clean if not --no-clean
    if [ "$NO_CLEAN" = false ]; then
        write_info "Cleaning previous builds..."
        if [ -d "android" ]; then
            rm -rf android
        fi
    fi
    
    # Run prebuild
    write_info "Running: npm run prebuild"
    if ! npm run prebuild 2>&1 | grep -E "(Prebuild|generated|created|WARN|error)" || true; then
        write_error "Prebuild failed"
        exit 2
    fi
    
    write_success "Native Android project generated"
    
    write_step "5/6" "Building APK..."
    write_info "This may take 5-10 minutes..."
    
    cd "$PROJECT_ROOT/android"
    
    START_TIME=$(date +%s)
    
    # Run gradle build
    if ! ./gradlew assembleRelease 2>&1 | grep -E "(BUILD SUCCESSFUL|BUILD FAILED|error|:app:)" || true; then
        write_error "Gradle build failed"
        exit 2
    fi
    
    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))
    
    cd "$PROJECT_ROOT"
    
    write_success "APK build completed in ${DURATION}s"
    
    write_step "6/6" "Locating APK file..."
    
    APK_PATH="$PROJECT_ROOT/android/app/build/outputs/apk/release/app-release-unsigned.apk"
    
    if [ -f "$APK_PATH" ]; then
        APK_SIZE=$(du -h "$APK_PATH" | cut -f1)
        write_success "APK found: $APK_PATH"
        
        echo ""
        write_success "Build process completed successfully!"
        echo ""
        echo -e "${CYAN}APK Details:${NC}"
        echo "  Size: $APK_SIZE"
        echo "  Location: $APK_PATH"
        echo ""
        write_info "Next steps:"
        echo "  1. Transfer APK to Android device"
        echo "  2. Install command:"
        echo "     adb install $APK_PATH"
        echo ""
        
        # Offer to copy to home directory
        read -p "Copy APK to home directory? (y/n) " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            cp "$APK_PATH" "$HOME/app-release-unsigned.apk"
            write_success "APK copied to $HOME/"
        fi
    else
        write_error "APK file not found at expected location"
        write_info "Expected: $APK_PATH"
        exit 2
    fi
    
    exit 0
fi

# Shouldn't reach here
write_error "Invalid method: $METHOD"
exit 1
