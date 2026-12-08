# NHANGIAN_NKH

## Cập nhật ứng dụng Android qua OTA

APK production được cấu hình nhận bản cập nhật qua Expo EAS Update trên kênh `production`. Sau khi cài APK có OTA, sửa JavaScript/giao diện hoặc tài nguyên rồi phát hành bản mới bằng:

```sh
npx eas-cli@latest update --channel production --platform android --environment production --message "Mô tả thay đổi"
```

Ứng dụng kiểm tra bản mới khi khởi động. Đóng hẳn rồi mở lại ứng dụng để tải và áp dụng bản cập nhật.

Thay đổi native, thêm module native hoặc nâng Expo SDK cần build APK mới. Nếu thay đổi native, hãy giữ `runtimeVersion` đồng bộ với `expo_runtime_version` trong `android/app/src/main/res/values/strings.xml`.
