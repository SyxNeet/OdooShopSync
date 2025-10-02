## 📑 Mô tả chi tiết tích hợp Odoo ↔ Shopify (dịch đầy đủ)

Ứng dụng tích hợp này đồng bộ tồn kho, đơn hàng, sản phẩm, khách hàng và giá giữa Odoo ERP và Shopify.
Hướng đồng bộ của từng luồng có thể được cấu hình trong giao diện (UI) của ứng dụng Shopify: bạn có thể chọn Odoo → Shopify, Shopify → Odoo, hoặc hai chiều (bidirectional) cho từng loại dữ liệu (có ngoại lệ được ghi chú bên dưới).

**Đơn hàng** (Orders)

Hướng đồng bộ: Chỉ có Shopify → Odoo.

Cách hoạt động:

Đơn hàng được import từ Shopify vào Odoo (khi tạo mới và khi cập nhật).

Không có chiều ngược lại vì tất cả đơn bán hàng đều phát sinh từ Shopify.

Mỗi đơn Shopify được tạo trong Odoo (dưới dạng sale.order) ngay khi đơn được đặt, từ đó sẽ kích hoạt quy trình lập hóa đơn (invoicing) và giao hàng (fulfillment) trong Odoo.

Trạng thái thanh toán/giao hàng và hoàn tiền cũng được phản ánh trong kế toán của Odoo.

(UI không cung cấp tùy chọn hướng đồng bộ khác cho đơn hàng.)

**Sản phẩm**(Products)

Hướng đồng bộ: Odoo → Shopify, Shopify → Odoo, hoặc hai chiều.

Cách hoạt động:

Bạn có thể đặt Odoo làm hệ thống quản lý chính (master): tạo/chỉnh sửa sản phẩm trong Odoo rồi đẩy sang Shopify.

Hoặc import sản phẩm Shopify về Odoo.

Hoặc bật đồng bộ hai chiều để mọi chỉnh sửa ở một bên đều được phản ánh sang bên kia.

Mặc định: Odoo → Shopify (quản lý danh mục sản phẩm trong Odoo, rồi publish sang Shopify).

Thông tin đồng bộ: bao gồm biến thể (variants), mô tả, hình ảnh, danh mục/thẻ (categories/tags), v.v. để đảm bảo danh mục sản phẩm nhất quán giữa các nền tảng.

**Tồn kho (Stock / Inventory)**

Hướng đồng bộ: Odoo → Shopify, Shopify → Odoo, hoặc hai chiều.

Cách hoạt động:

Có thể đẩy tồn kho từ Odoo sang Shopify (Odoo là hệ thống dữ liệu chính, Shopify chỉ hiển thị cập nhật).

Hoặc lấy các điều chỉnh tồn kho từ Shopify về Odoo.

Hoặc bật đồng bộ hai chiều để giữ số lượng luôn khớp.

Trên thực tế, Odoo thường được coi là nguồn dữ liệu tồn kho chính: mỗi đơn hàng trên Shopify sẽ giảm tồn kho trong Odoo (do đơn hàng được import), sau đó Odoo có thể đẩy cập nhật tồn kho ngược lại Shopify để phản ánh tình trạng hàng.

Tùy chọn hai chiều cho phép bạn import số lượng ban đầu từ Shopify rồi tiếp tục cập nhật trực tiếp.

Mặc định: Odoo → Shopify, chạy theo lịch (ví dụ: mỗi 15 phút).

(Cần mapping vị trí/kho (location/warehouse mapping).)

**Khách hàng (Customers)**

Hướng đồng bộ: Odoo → Shopify, Shopify → Odoo, hoặc hai chiều.

Cách hoạt động:

Có thể tạo/cập nhật khách hàng Odoo từ Shopify (ví dụ: khi có đơn hàng web, khách hàng được tạo trong Odoo).

Có thể đẩy khách hàng từ Odoo sang Shopify.

Hoặc bật đồng bộ hai chiều để mọi thay đổi được phản ánh ở cả hai bên.

Mặc định: Đồng bộ hai chiều.

Chi tiết: Mỗi khách hàng mới trên Shopify sẽ được ghi lại trong Odoo (dưới dạng res.partner), và khách hàng từ Odoo có thể export sang Shopify.

(UI cho phép chọn hướng đồng bộ và bật/tắt việc đồng bộ này.)

Cơ chế: Sử dụng Webhook + backfill theo lịch; loại bỏ trùng lặp dựa trên ID/email bên ngoài.

**Giá (Prices)**

Hướng đồng bộ: Odoo → Shopify, Shopify → Odoo, hoặc hai chiều.

Cách hoạt động:

Đồng bộ giá bán sản phẩm theo hướng mong muốn.

Thông thường giá trong danh mục Odoo sẽ được gửi sang Shopify để đảm bảo giá hiển thị trên cửa hàng trực tuyến luôn chính xác.

Ngược lại, một số đội ngũ chỉnh sửa giá khuyến mãi trực tiếp trong Shopify và pull ngược về Odoo.

Đồng bộ hai chiều giúp giá luôn khớp.

Ví dụ: khi giá trong Odoo được cập nhật, biến thể tương ứng trên Shopify sẽ được cập nhật qua GraphQL (productVariantUpdate) thay vì API REST cũ.

Khi giá trong Shopify thay đổi, tích hợp có thể gọi API Odoo để cập nhật trường list_price.

Giá khuyến mãi cũng cần được đồng bộ nếu được cấu hình trong một trong hai hệ thống (Shopify hoặc Odoo).

Mặc định: Odoo → Shopify (được khuyến nghị để quản lý giá tập trung trong ERP).

**⏱️ Thời gian thực vs. Lịch đồng bộ**

Thời gian thực (real-time): Đơn hàng và một số sự kiện (ví dụ: tạo khách hàng) dựa trên Webhook hoặc polling thường xuyên để đảm bảo đồng bộ gần như ngay lập tức.

Theo lịch (scheduled): Các dữ liệu khác như tồn kho và sản phẩm thường đồng bộ theo lịch có thể cấu hình (ví dụ: mỗi 15/30 phút) hoặc đồng bộ thủ công từ UI.

UI hỗ trợ: Ứng dụng theo dõi trạng thái từng lần đồng bộ (có log và tiến trình real-time qua WebSocket trong UI). Điều này đảm bảo idempotency: không tạo dữ liệu trùng lặp khi chạy lại đồng bộ trên cùng một dữ liệu, nhờ vào việc dùng chung các ID và trường tham chiếu.
