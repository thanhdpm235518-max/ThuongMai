# Lá Mây

Cài Node.js 24 hoặc mới hơn. Trong thư mục ThuongMai chạy `npm start` (PowerShell có thể dùng `npm.cmd start`). Không cần cài thư viện. Dừng bằng Ctrl+C.

- Đăng nhập tại http://127.0.0.1:8000/login.html. Chọn Đăng ký ngay để tạo tài khoản khách bằng email và mật khẩu từ 8 ký tự. Sau đăng ký, khách được chuyển vào cửa hàng.
- Quản trị tại http://127.0.0.1:8000/admin.html dùng tài khoản `admin`. Mật khẩu ngẫu nhiên tạo lần đầu trong `data/admin.txt`. Đổi nội dung tệp và khởi động lại để đổi mật khẩu.
- Chọn **Đơn từ cửa hàng** để xử lý đơn thật trên máy chủ cục bộ. Dữ liệu mẫu và bản nháp quản trị vẫn lưu riêng trong trình duyệt.
- SQLite nằm trong `data/shop.sqlite`. Dừng máy chủ trước khi sao lưu tệp. Giữ riêng thư mục data vì có thông tin người nhận và mật khẩu. Mỗi bản clone có cơ sở dữ liệu riêng.
- Kho ban đầu có 30 hộp mỗi mã. Giá khởi tạo từ dist/tea.js, tính bằng đồng trong SQLite. Hệ thống trừ kho khi đặt, ghi doanh thu khi hoàn tất. Mã LAMAY10 giảm 10%. Chỉ hỗ trợ COD.
- Giỏ hàng lưu riêng theo tài khoản trong trình duyệt. Đơn và điểm mới gắn với tài khoản. Đơn trước khi có đăng nhập vẫn hiện trong quản trị và không tự gán cho khách. Phiên admin kéo dài 8 giờ, phiên khách kéo dài 7 ngày. Admin nhóm người nhận theo số điện thoại.
- Chạy cục bộ để demo với dữ liệu giả. Không dùng Live Server hay mở trực tiếp index.html vì các cách đó thiếu API. Chưa cấu hình HTTPS, xác minh email, khôi phục mật khẩu, cổng thanh toán hay giao vận.

Trang chủ công khai tại http://127.0.0.1:8000/ cho phép xem sản phẩm và thêm vào giỏ. Chọn Đăng nhập hoặc Đăng ký ở góc trên bên phải. Khách cần đăng nhập để đặt hàng.
