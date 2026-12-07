# Admin UI mới

## Điều hướng
- `#/admin` hoặc `#/admin/dashboard`: tổng quan đồng bộ.
- `#/admin/soundcloud`: quản lý track SoundCloud.
- `#/admin/youtube/fancam`: quản lý video Fancam.
- `#/admin/youtube/promo`: quản lý video quảng cáo.
- `#/admin/youtube/eras`: quản lý Era.
- `#/admin/system/sync`: đồng bộ và nhật ký.
- `#/admin/system/snapshots`: Snapshot thủ công (công cụ nâng cao, không phải thao tác hằng ngày).
- `#/admin/system/csv`: nhập / xuất CSV.
- `#/admin/system/milestones`: cột mốc.
- `#/admin/system/settings`: cài đặt website.

## Dữ liệu tự động
Admin có nút **Đồng bộ ngay**, gọi Edge Function `daily-sync` bằng JWT của phiên đăng nhập. Lịch Cron/GitHub Actions vẫn phải được cấu hình và triển khai ở backend như hướng dẫn trong `README_BACKEND.md`.

Lưu ý: `daily-sync` chỉ đồng bộ các dòng đã tồn tại trong `tracked_items`. Khi khởi tạo lại dữ liệu, Admin cần thêm link mỗi track/video một lần. Việc thêm link gọi `add-item`, tự lấy metadata và số đếm hiện tại, sau đó các lần cập nhật tiếp theo do lịch tự động thực hiện. Snapshot lịch sử của những ngày trước không thể tự khôi phục nếu trước đó chưa được lưu.
