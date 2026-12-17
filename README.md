# Lâu Đài Tám Bóng Người — Online 2–3 người

## Cấu trúc

- `server.js`: HTTP server, WebSocket cho phòng, đồng bộ trạng thái/vật phẩm, chat và chuyển tiếp tín hiệu WebRTC.
- `public/index.html`: game Three.js và giao diện chơi.
- `package.json`: dependencies và lệnh chạy.
- `render.yaml`: cấu hình Render Blueprint.

## Cài đặt đồ họa

Trong menu game có ba mức đồ họa, được lưu riêng trên thiết bị người chơi:

- **Thấp:** giới hạn render 30 FPS và giảm pixel ratio để ưu tiên máy yếu.
- **Vừa:** giới hạn render 45 FPS, cân bằng hiệu năng và hình ảnh.
- **Cao:** giới hạn render 60 FPS, dùng độ phân giải render cao hơn.

Có thể mở nút **⚙ Đồ họa** trong trận để đổi mức. Việc giới hạn FPS chỉ giới hạn số lần vẽ khung hình; cập nhật mô phỏng và đồng bộ online vẫn tiếp tục chạy.

## Chạy local

```bash
npm install
npm start
```

Mở `http://localhost:3000`.

## Đưa lên Render

Tạo Web Service từ repository GitHub:

- Runtime: Node
- Root Directory: để trống
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check Path: `/healthz`

## Chơi Online

- Mỗi phòng tối đa 3 người; tối thiểu 2 người.
- Chủ phòng tạo phòng và gửi mã. Khi có 2 người, chủ phòng có thể chọn **Bắt đầu với 2 người**; có thể chờ người thứ 3 trước khi bắt đầu. Khi đủ 3 người, phòng tự bắt đầu.
- Thang máy sang Chương 2 chờ tất cả người đang kết nối trong phòng (2/2 hoặc 3/3) vào cabin.
- Khi đang chơi, nhấn Enter để nhả chuột và mở ô chat. Nhấn Enter trong ô chat để gửi tin nhắn cho cả đội; nhấn Esc để rời ô chat.
- Khi đã chat xong, bấm nút **🔒 KHÓA CHUỘT** ở gần phía trên giữa màn hình để khóa chuột lại. Việc nhả chuột không còn tự động tạm dừng trận đấu.
- Chọn **Bật mic** để cấp quyền micro và nói chuyện. Trình duyệt cần HTTPS (Render cung cấp HTTPS).

## Gọi thoại

Âm thanh dùng WebRTC peer-to-peer dạng mesh cho tối đa 3 người. Máy chủ WebSocket chỉ chuyển tiếp tín hiệu thiết lập kết nối; không nhận hoặc lưu âm thanh. Cấu hình mặc định dùng STUN công cộng để tìm đường kết nối. Một số mạng di động/NAT nghiêm ngặt có thể yêu cầu TURN server; nếu cuộc gọi không kết nối trên một mạng cụ thể, cần thêm thông tin TURN vào cấu hình RTC.

## Lưu ý

Trạng thái phòng lưu trong bộ nhớ tiến trình; phòng sẽ mất khi dịch vụ khởi động lại hoặc deploy lại. Không đóng/mở lại trang nếu chưa lưu mã phòng và token phiên trong cùng trình duyệt.

## Android và iPhone

- Nên xoay ngang màn hình để có vùng nhìn rộng và nút điều khiển không che khuất.
- Cần joystick bên trái để di chuyển; vuốt vùng trống trên màn hình để xoay camera.
- Các nút cảm ứng: 📷 chụp ảnh, E tương tác, 🔦 đèn pin, 🏃 chạy.
- Nhấn 💬 để mở/đóng chat đội trên điện thoại; trong cửa sổ chat có nút bật/tắt micro.
- Trên iPhone, mở game bằng Safari hoặc trình duyệt hỗ trợ WebGL và cho phép truy cập micro khi được hỏi. Render dùng HTTPS nên hỗ trợ xin quyền micro.
- Đồ họa mặc định ở mức Thấp trên thiết bị cảm ứng nếu thiết bị chưa từng lưu lựa chọn; người chơi có thể đổi mức trong menu hoặc bằng nút ⚙ Đồ họa.
- Giao diện dùng safe-area của iPhone và Visual Viewport để bố trí lại khi xoay máy hoặc mở bàn phím ảo.
