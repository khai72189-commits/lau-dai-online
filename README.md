# Lâu Đài Tám Bóng Người — Online 3 người

## Chạy thử trên máy tính

Yêu cầu Node.js 18 trở lên.

```bash
npm install
npm start
```

Mở `http://localhost:3000` trên trình duyệt. Hai máy khác nhau không thể kết nối với nhau qua `localhost`; để chơi cùng bạn bè, hãy triển khai máy chủ lên Render.

## Triển khai lên Render

1. Giải nén gói này.
2. Đưa toàn bộ thư mục `render-multiplayer-game` lên một repository GitHub.
3. Đưa **các tệp bên trong** thư mục `render-multiplayer-game` (gồm `render.yaml`, `package.json`, `server.js` và thư mục `public`) lên thư mục gốc của repository GitHub. Sau đó vào Render, chọn **New → Blueprint** và kết nối repository đó. Render sẽ đọc `render.yaml` và tạo Web Service.
4. Nếu tạo Web Service thủ công, chọn Runtime **Node**, Build Command `npm install`, Start Command `npm start`. Không cần tự đặt cổng; ứng dụng đọc biến `PORT` của Render.
5. Mở địa chỉ `https://...onrender.com` sau khi deploy thành công.

## Tạo phòng và mời bạn bè

1. Mỗi người mở cùng địa chỉ Render và nhập tên.
2. Người đầu tiên chọn **Online → Tạo phòng mới**. Mã phòng sẽ tự hiện trong ô mã phòng.
3. Chia sẻ mã đó cho hai người còn lại.
4. Hai người còn lại nhập mã rồi nhấn **Tham gia phòng**. Game tự bắt đầu khi đủ đúng 3 người.

Online chỉ hoạt động khi mở game từ địa chỉ Render (hoặc máy chủ Node ở localhost), không hoạt động khi mở trực tiếp file HTML bằng `file://`.

## Đồng bộ trong phòng

- Ảnh chụp 8 bộ phận, linh kiện, manh mối, ghi chép và vật phẩm nhiệm vụ được chia sẻ cho cả đội.
- Pin là tài nguyên cá nhân: người nhặt được mới tăng pin và pin không biến mất khỏi thế giới của đồng đội.
- Nhật ký bên phải màn hình ghi người chơi đã chụp hoặc lấy gì.
- Người chơi di chuyển độc lập; mỗi người thấy đồng đội ở đúng tầng của họ.
- Ma chính tìm người chơi gần nhất trên cùng tầng. Nếu đội bị chia giữa tầng trệt và tầng 2, một bóng ma phụ xuất hiện ở tầng còn lại để đuổi người đang ở đó.
- Thang máy chỉ chuyển chương khi cả 3 người đều ở trong cabin.

## Lưu ý

Máy chủ dùng WebSocket để đồng bộ vị trí và sự kiện. Dữ liệu phòng được lưu trong bộ nhớ tiến trình; khi dịch vụ Render khởi động lại, các phòng đang chơi sẽ bị xóa và cần tạo phòng mới. Gói này giữ nguyên nội dung map và tài nguyên game hiện có, đồng thời giảm pixel ratio khi chơi online để nhẹ hơn trên máy người chơi.
