FROM node:24-bookworm-slim AS node_base

FROM eclipse-temurin:21-jdk-noble

ENV DEBIAN_FRONTEND=noninteractive
ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=/opt/android-sdk
ENV PATH="${PATH}:${ANDROID_HOME}/cmdline-tools/latest/bin:${ANDROID_HOME}/platform-tools"

# Sao chép Node.js 24 LTS & npm trực tiếp từ image chính thức (tránh lỗi mạng apt-get)
COPY --from=node_base /usr/local/bin/node /usr/local/bin/node
COPY --from=node_base /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && node -v && npm -v

# Cài đặt Android SDK Command Line Tools bằng curl + jar (có sẵn trong JDK 21)
RUN mkdir -p ${ANDROID_HOME}/cmdline-tools \
    && curl -fsSL https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -o /tmp/cmdline-tools.zip \
    && cd ${ANDROID_HOME}/cmdline-tools \
    && jar xf /tmp/cmdline-tools.zip \
    && mv ${ANDROID_HOME}/cmdline-tools/cmdline-tools ${ANDROID_HOME}/cmdline-tools/latest \
    && chmod +x ${ANDROID_HOME}/cmdline-tools/latest/bin/* \
    && rm -f /tmp/cmdline-tools.zip \
    && yes | sdkmanager --licenses > /dev/null \
    && sdkmanager --install \
      "platform-tools" \
      "platforms;android-36" \
      "platforms;android-37" \
      "build-tools;37.0.0" \
      "ndk;27.1.12297006" \
      "cmake;3.22.1"

WORKDIR /app

# Cài dependencies Node.js (bao gồm hermes-compiler cho Linux)
COPY package.json package-lock.json ./
RUN npm ci

# Copy toàn bộ mã nguồn dự án và cấu hình Android
COPY . .

# Chuẩn hóa line-ending gradlew và build APK Release
RUN sed -i 's/\r$//' android/gradlew \
    && chmod +x android/gradlew \
    && cd android \
    && ./gradlew assembleRelease --no-daemon --max-workers=4 \
    && mkdir -p /apk-out \
    && cp /app/android/app/build/outputs/apk/release/app-release.apk /apk-out/DanGianHub-1.0.0.apk

CMD ["sh", "-c", "mkdir -p /dist && cp -f /apk-out/DanGianHub-1.0.0.apk /dist/DanGianHub-1.0.0.apk && ls -lh /dist/DanGianHub-1.0.0.apk"]
