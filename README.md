# Sân Heo Nhỏ

Game nuôi heo 2D bằng tiếng Việt, chạy trên trình duyệt máy tính và điện thoại. Bạn bắt đầu với bốn chú heo và sáu chỗ trong sân.

## Chơi thử

- Chạm vào heo để xem hồ sơ, đổi tên, cho ăn, cho uống hoặc ghép cặp. Khi đói hoặc khát, heo tự đi đến máng. Chạm vào máng để châm đầy từ túi đồ.
- Chọn **Đội hình** rồi nhấn **Tập trung**. Cả đàn giữ đội hình đủ 5 giây kể từ khi chú cuối cùng vào vị trí. Sau đó, heo tiếp tục việc đang làm.
- Chọn **Phối giống** để xem khả năng di truyền trước khi ghép cặp. Sân giữ chỗ cho heo con ngay khi xác nhận. Chạm vào số heo ở đầu màn hình để xem thời gian chờ.
- Trong **Trang trí**, chọn một trong ba bố cục và bảy khung cảnh. Máng ăn và máng nước luôn giữ nguyên vị trí.
- Trong **Bạn bè**, tải ảnh sân hoặc chia sẻ mã thiệp. Mã chứa tên người chơi, khung cảnh và các loại heo ở thời điểm tạo thiệp.

Trò chơi lưu tiến trình và thiệp trên trình duyệt hiện tại bằng `localStorage`. Xóa dữ liệu trang web sẽ xóa bản lưu. Thời gian chờ sinh 30 phút, thời gian nghỉ 2 giờ của bố mẹ và thời gian trưởng thành 6 giờ của heo con vẫn được tính khi đóng trình duyệt.

## Chạy tại máy

Dùng Node.js 22.12 trở lên và npm.

```sh
npm ci
npm run dev
```

Mở địa chỉ Vite hiển thị trong terminal. Trò chơi không cần tài khoản hay máy chủ dữ liệu.

## Kiểm thử và đóng gói

```sh
npm test
npm run build
npm run preview
```

Bản dựng nằm trong `dist/`. Có thể phục vụ thư mục này bằng máy chủ web tĩnh ở đường dẫn gốc hoặc đường dẫn con.

Phông chữ Nunito đi kèm [giấy phép SIL Open Font License](public/Nunito-OFL.txt).
