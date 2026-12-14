-- =====================================================================
-- Dữ liệu DEMO cho môi trường phát triển (chạy SAU Cinema.sql, trên database trống)
--   psql -U postgres -d cinex -f SeedData.sql
--
-- Tạo: thể loại, phim (poster có sẵn trong API wwwroot/img), 2 rạp, 4 phòng chiếu,
-- suất chiếu 7 ngày tới (tính theo ngày chạy script), đồ ăn, mã giảm giá,
-- tài khoản demo cho 4 vai trò và lịch sử đặt vé/đánh giá 3 tháng gần đây
-- (để trang thống kê có số liệu).
--
-- Tài khoản demo (mật khẩu chung: Demo@123):
--   admin  (Admin)   owner (Owner)   staff (Staff)   khachhang (Customer)
-- Không dùng script này cho môi trường thật.
-- =====================================================================

-- Script lưu UTF-8: báo cho psql đọc đúng tiếng Việt (Windows mặc định WIN1252).
SET client_encoding = 'UTF8';

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
    v_pass text := crypt('Demo@123', gen_salt('bf', 10));
    v_room record;
    v_row record;
    v_day int;
    v_slot time;
    v_movie int;
    v_dur interval;
    v_end time;
    v_movies int[];
    v_idx int;
    v_showtime int;
    v_booking int;
    v_user int;
    v_customers int[];
    v_seat record;
    v_total int;
    v_n int;
    v_status text;
    r int;
BEGIN
    -- -----------------------------------------------------------------
    -- Tài khoản
    -- -----------------------------------------------------------------
    INSERT INTO "User" ("RoleID","Password","Email","PhoneNumber","Dob","FullName","Status") VALUES
        (1, v_pass, 'admin@cinex.local',     '0900000001', '1990-01-01', 'Quản trị viên',   'Active'),
        (3, v_pass, 'owner@cinex.local',     '0900000002', '1988-05-12', 'Nguyễn Chủ Rạp',  'Active'),
        (4, v_pass, 'staff@cinex.local',     '0900000003', '1998-09-20', 'Trần Soát Vé',    'Active'),
        (2, v_pass, 'khachhang@cinex.local', '0912345678', '2001-03-15', 'Lê Minh Khách',   'Active'),
        (2, v_pass, 'huong@cinex.local',     '0987654321', '1999-11-02', 'Phạm Thanh Hương','Active'),
        (2, v_pass, 'huy@cinex.local',       '0934567890', '2000-07-08', 'Đỗ Quang Huy',    'Active'),
        (2, v_pass, 'minhanh@cinex.local',   '0976543210', '2002-12-24', 'Võ Minh Anh',     'Active');

    SELECT array_agg("ID" ORDER BY "ID") INTO v_customers FROM "User" WHERE "RoleID" = 2;

    -- -----------------------------------------------------------------
    -- Thể loại & phim
    -- -----------------------------------------------------------------
    INSERT INTO "MovieCategory" ("Name") VALUES
        ('Hành động'), ('Khoa học viễn tưởng'), ('Tình cảm'), ('Kinh dị'),
        ('Hoạt hình'), ('Hài'), ('Chính kịch'), ('Nhạc kịch');

    INSERT INTO "Movies" ("Title","Description","CategoryID","ReleaseDate","Duration","TrailerURL","Actor","Director","Poster","Status") VALUES
    ('Interstellar',
     'Khi Trái Đất dần không còn sự sống, một nhóm phi hành gia du hành xuyên qua hố đen để tìm ngôi nhà mới cho nhân loại.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Khoa học viễn tưởng'), CURRENT_DATE - 40, '02:49', 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
     'Matthew McConaughey, Anne Hathaway, Jessica Chastain', 'Christopher Nolan', 'interstellar.jpg', 'Active'),
    ('Inception',
     'Kẻ trộm giấc mơ Dom Cobb nhận phi vụ cuối cùng: không đánh cắp mà gieo một ý tưởng vào tiềm thức mục tiêu.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Khoa học viễn tưởng'), CURRENT_DATE - 30, '02:28', 'https://www.youtube.com/watch?v=YoHD9XEInc0',
     'Leonardo DiCaprio, Joseph Gordon-Levitt, Elliot Page', 'Christopher Nolan', 'inception.jpg', 'Active'),
    ('The Dark Knight',
     'Batman đối đầu Joker – kẻ muốn đẩy Gotham vào hỗn loạn và buộc người hùng phải vượt qua giới hạn của chính mình.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hành động'), CURRENT_DATE - 25, '02:32', 'https://www.youtube.com/watch?v=EXeTwQWrcwY',
     'Christian Bale, Heath Ledger, Aaron Eckhart', 'Christopher Nolan', 'dark_knight.jpg', 'Active'),
    ('Spider-Man: No Way Home',
     'Danh tính bị lộ, Peter Parker nhờ Doctor Strange giúp đỡ – nhưng phép thuật mở ra cánh cửa tới đa vũ trụ.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hành động'), CURRENT_DATE - 18, '02:28', 'https://www.youtube.com/watch?v=JfVOs4VSpmA',
     'Tom Holland, Zendaya, Benedict Cumberbatch', 'Jon Watts', 'spiderman.jpg', 'Active'),
    ('Titanic',
     'Chuyện tình định mệnh giữa Jack và Rose trên chuyến hải trình đầu tiên – và cuối cùng – của con tàu huyền thoại.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Tình cảm'), CURRENT_DATE - 60, '03:15', NULL,
     'Leonardo DiCaprio, Kate Winslet', 'James Cameron', 'titanic.jpg', 'Active'),
    ('The Conjuring',
     'Cặp đôi điều tra hiện tượng siêu nhiên Ed và Lorraine Warren giúp một gia đình bị thế lực bóng tối đeo bám.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Kinh dị'), CURRENT_DATE - 12, '01:52', NULL,
     'Vera Farmiga, Patrick Wilson', 'James Wan', 'conjuring.jpg', 'Active'),
    ('La La Land',
     'Nữ diễn viên đầy hoài bão và chàng nghệ sĩ jazz gặp nhau ở Los Angeles – nơi tình yêu và ước mơ giằng co.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Nhạc kịch'), CURRENT_DATE - 50, '02:08', 'https://www.youtube.com/watch?v=0pdqf4P9MB8',
     'Ryan Gosling, Emma Stone', 'Damien Chazelle', 'lalaland.jpg', 'Active'),
    ('Frozen II',
     'Elsa, Anna cùng những người bạn rời Arendelle, lên đường khám phá nguồn gốc sức mạnh băng giá của Elsa.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hoạt hình'), CURRENT_DATE - 8, '01:43', 'https://www.youtube.com/watch?v=Zi4LMpSDccc',
     'Idina Menzel, Kristen Bell, Josh Gad', 'Chris Buck, Jennifer Lee', 'frozen2.jpg', 'Active'),
    ('The Matrix',
     'Hacker Neo phát hiện thế giới anh đang sống chỉ là mô phỏng, và anh có thể là người giải phóng nhân loại.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Khoa học viễn tưởng'), CURRENT_DATE - 70, '02:16', 'https://www.youtube.com/watch?v=vKQi3bBA1y8',
     'Keanu Reeves, Laurence Fishburne, Carrie-Anne Moss', 'Lana Wachowski, Lilly Wachowski', 'matrix.jpg', 'Active'),
    ('Forrest Gump',
     'Cuộc đời phi thường của chàng trai giản dị Forrest Gump đi qua những sự kiện lớn của nước Mỹ thế kỷ 20.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Chính kịch'), CURRENT_DATE - 45, '02:22', NULL,
     'Tom Hanks, Robin Wright', 'Robert Zemeckis', 'forrest_gump.jpg', 'Active'),
    ('The Hangover',
     'Ba người bạn tỉnh dậy ở Las Vegas sau bữa tiệc độc thân, chú rể mất tích và không ai nhớ chuyện gì đã xảy ra.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hài'), CURRENT_DATE - 20, '01:40', NULL,
     'Bradley Cooper, Ed Helms, Zach Galifianakis', 'Todd Phillips', 'hangover.jpg', 'Active'),
    -- Sắp chiếu
    ('Avatar 3',
     'Gia đình Sully tiếp tục hành trình trên Pandora và chạm trán một bộ tộc Na''vi hoàn toàn mới.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Khoa học viễn tưởng'), CURRENT_DATE + 12, '03:10', NULL,
     'Sam Worthington, Zoe Saldaña, Sigourney Weaver', 'James Cameron', 'avatar3.jpg', 'Active'),
    ('Toy Story 5',
     'Woody, Buzz và cả nhóm đồ chơi đối mặt thử thách mới khi công nghệ xâm chiếm giờ chơi của bọn trẻ.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hoạt hình'), CURRENT_DATE + 20, '01:45', NULL,
     'Tom Hanks, Tim Allen', 'Andrew Stanton', 'toy_story5.jpg', 'Active'),
    ('Snow White',
     'Phiên bản người đóng của câu chuyện cổ tích nàng Bạch Tuyết và bảy chú lùn.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Nhạc kịch'), CURRENT_DATE + 9, '01:49', NULL,
     'Rachel Zegler, Gal Gadot', 'Marc Webb', 'SnowWhite.jpg', 'Active'),
    ('Mickey 17',
     'Mickey là "nhân viên dùng một lần" trong sứ mệnh chinh phục hành tinh băng giá – chết đi rồi lại được tái tạo.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Khoa học viễn tưởng'), CURRENT_DATE + 5, '02:17', NULL,
     'Robert Pattinson, Naomi Ackie, Mark Ruffalo', 'Bong Joon-ho', 'Mickey17.jpg', 'Active'),
    ('Frozen III',
     'Phần tiếp theo của loạt phim hoạt hình đình đám về hai chị em Elsa và Anna.',
     (SELECT "ID" FROM "MovieCategory" WHERE "Name"='Hoạt hình'), CURRENT_DATE + 30, '01:50', NULL,
     'Idina Menzel, Kristen Bell', 'Jennifer Lee', 'frozen3.jpg', 'Active');

    -- Độ tuổi (P, K, T13, T16, T18) và ngôn ngữ
    UPDATE "Movies" m SET "AgeRating" = v.age, "Language" = v.lang
    FROM (VALUES
        ('Interstellar', 'T13', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Inception', 'T13', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('The Dark Knight', 'T16', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Spider-Man: No Way Home', 'T13', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Titanic', 'T16', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('The Conjuring', 'T18', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('La La Land', 'P', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Frozen II', 'P', 'Tiếng Anh - Lồng tiếng Việt'),
        ('The Matrix', 'T16', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Forrest Gump', 'T13', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('The Hangover', 'T18', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Avatar 3', 'T13', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Toy Story 5', 'P', 'Tiếng Anh - Lồng tiếng Việt'),
        ('Snow White', 'P', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Mickey 17', 'T16', 'Tiếng Anh - Phụ đề Tiếng Việt'),
        ('Frozen III', 'P', 'Tiếng Anh - Lồng tiếng Việt')
    ) AS v(title, age, lang)
    WHERE m."Title" = v.title;

    -- Thể loại của phim (bảng nối): mỗi phim gắn với thể loại chính
    INSERT INTO "MovieCategoryMap" ("MovieID", "CategoryID")
    SELECT "ID", "CategoryID" FROM "Movies" WHERE "CategoryID" IS NOT NULL;

    -- -----------------------------------------------------------------
    -- Rạp, phòng chiếu, ghế (A–C thường, D–F VIP ... tuỳ phòng)
    -- -----------------------------------------------------------------
    INSERT INTO "Cinema" ("Location","City","Name","Status") VALUES
        ('72 Lê Thánh Tôn, Quận 1', 'TP. Hồ Chí Minh', 'CineX Sài Gòn Center', 'Active'),
        ('Tầng 5, 54 Liễu Giai, Ba Đình', 'Hà Nội', 'CineX Hà Nội Lotte', 'Active');

    INSERT INTO "Room" ("Name","CinemaID","NumberOfRows")
    SELECT x.name, c."ID", x.nrows
    FROM (VALUES ('CineX Sài Gòn Center','Phòng 1',8), ('CineX Sài Gòn Center','Phòng 2 - IMAX',10),
                 ('CineX Hà Nội Lotte','Phòng 1',8), ('CineX Hà Nội Lotte','Phòng 2',7)) AS x(cinema,name,nrows)
    JOIN "Cinema" c ON c."Name" = x.cinema;

    FOR v_room IN SELECT "ID", "NumberOfRows" FROM "Room" ORDER BY "ID" LOOP
        FOR r IN 1..v_room."NumberOfRows" LOOP
            INSERT INTO "Rows" ("RowName","RoomID","NumberOfColumns","Type")
            VALUES (chr(64 + r), v_room."ID", CASE WHEN v_room."NumberOfRows" >= 10 THEN 14 ELSE 12 END,
                    CASE WHEN r > v_room."NumberOfRows" - 3 AND r < v_room."NumberOfRows" + 1 AND r > 3 THEN 'VIP' ELSE 'Regular' END);
        END LOOP;
    END LOOP;

    FOR v_row IN SELECT "ID", "RowName", "NumberOfColumns" FROM "Rows" ORDER BY "ID" LOOP
        INSERT INTO "Seat" ("SeatName","RowID","Status")
        SELECT v_row."RowName" || g, v_row."ID", 'Available' FROM generate_series(1, v_row."NumberOfColumns") g;
    END LOOP;
    -- Vài ghế đang bảo trì
    UPDATE "Seat" SET "Status" = 'Inactive'
    WHERE "ID" IN (SELECT s."ID" FROM "Seat" s JOIN "Rows" rw ON rw."ID" = s."RowID"
                   WHERE rw."RoomID" = (SELECT MIN("ID") FROM "Room") AND s."SeatName" IN ('A1','A12'));

    -- -----------------------------------------------------------------
    -- Đồ ăn & mã giảm giá
    -- -----------------------------------------------------------------
    INSERT INTO "FoodAndDrinks" ("Name","Price","Quantity","Image","Status") VALUES
        ('Bắp rang bơ (L)',        65000, 500, 'popcorn.jpg',     'Active'),
        ('Coca-Cola (L)',           39000, 500, 'coke.jpg',        'Active'),
        ('Combo 1 bắp + 1 nước',    89000, 300, 'combonuowc.jpg',  'Active'),
        ('Combo đôi 1 bắp + 2 nước',119000, 300, 'gia-bap-nuoc-cgv-1.jpg', 'Active'),
        ('Khoai tây chiên',         45000, 200, 'fries.jpg',       'Active'),
        ('Hotdog',                  49000, 150, 'hotdog.jpg',      'Active'),
        ('Nachos phô mai',          55000, 150, 'nachos.jpg',      'Active'),
        ('Tacos',                   59000,   0, 'tacos.jpg',       'Inactive');

    INSERT INTO "Discount" ("Code","DiscountValue","StartDate","EndDate") VALUES
        ('WELCOME10', 10, CURRENT_DATE - 30, CURRENT_DATE + 60),
        ('CINEFAN20', 20, CURRENT_DATE - 5,  CURRENT_DATE + 30),
        ('TET2027',   15, CURRENT_DATE + 20, CURRENT_DATE + 50),
        ('SUMMER5',    5, CURRENT_DATE - 120, CURRENT_DATE - 60);

    -- -----------------------------------------------------------------
    -- Suất chiếu: 90 ngày trước (lịch sử) đến 7 ngày tới
    -- -----------------------------------------------------------------
    SELECT array_agg("ID" ORDER BY "ID") INTO v_movies FROM "Movies" WHERE "ReleaseDate" <= CURRENT_DATE;

    FOR v_room IN SELECT "ID" FROM "Room" ORDER BY "ID" LOOP
        FOR v_day IN -90..7 LOOP
            -- quá khứ: mỗi 3 ngày một ngày có lịch để dữ liệu gọn
            CONTINUE WHEN v_day < 0 AND v_day % 3 <> 0;
            v_slot := '09:00';
            v_idx := (v_room."ID" * 3 + v_day + 100) % array_length(v_movies, 1) + 1;
            LOOP
                v_movie := v_movies[v_idx];
                SELECT "Duration"::interval INTO v_dur FROM "Movies" WHERE "ID" = v_movie;
                -- kiểu time quay vòng qua nửa đêm (23:50 + 30 phút = 00:20): dừng khi đã vòng về trước 09:00
                EXIT WHEN v_slot < '09:00'::time OR v_slot + v_dur > '23:30'::time OR v_slot + v_dur < v_slot;
                -- chỉ xếp phim đã phát hành vào ngày đó
                IF (SELECT "ReleaseDate" FROM "Movies" WHERE "ID" = v_movie) <= CURRENT_DATE + v_day THEN
                    v_end := v_slot + v_dur;
                    INSERT INTO "Showtime" ("MovieID","RoomID","StartTime","EndTime","Date")
                    VALUES (v_movie, v_room."ID", v_slot, v_end, (CURRENT_DATE + v_day)::timestamp);
                    v_slot := v_end + interval '30 minutes';
                    -- làm tròn lên mốc 15 phút
                    v_slot := time '00:00' + make_interval(mins => (ceil(extract(epoch FROM v_slot) / 900) * 15)::int);
                ELSE
                    v_slot := v_slot + interval '30 minutes';
                END IF;
                v_idx := v_idx % array_length(v_movies, 1) + 1;
            END LOOP;
        END LOOP;
    END LOOP;

    -- -----------------------------------------------------------------
    -- Lịch sử đặt vé (đã thanh toán) cho thống kê, và một số vé sắp tới
    -- -----------------------------------------------------------------
    PERFORM setseed(0.42);
    FOR v_showtime IN
        SELECT "ID" FROM "Showtime"
        WHERE "Date" < CURRENT_DATE + 3 AND random() < 0.55
        ORDER BY "Date", "StartTime"
    LOOP
        FOR v_n IN 1..(1 + floor(random() * 4))::int LOOP
            v_user := v_customers[1 + floor(random() * array_length(v_customers, 1))::int];
            v_status := CASE
                WHEN (SELECT "Date" + "EndTime" FROM "Showtime" WHERE "ID" = v_showtime) < now()
                    THEN CASE WHEN random() < 0.85 THEN 'Confirmed' ELSE 'Pending' END
                ELSE 'Pending' END;
            INSERT INTO "Booking" ("UserID","ShowtimeID","BookingDate","Status","TotalPrice","TicketCode")
            VALUES (v_user, v_showtime,
                    (SELECT "Date" FROM "Showtime" WHERE "ID" = v_showtime) - (floor(random() * 3) || ' days')::interval + interval '10 hours',
                    v_status, 0,
                    chr(65 + floor(random() * 26)::int) || chr(65 + floor(random() * 26)::int) || lpad((floor(random() * 900000) + 100000)::text, 6, '0'))
            ON CONFLICT ("TicketCode") DO NOTHING
            RETURNING "ID" INTO v_booking;
            CONTINUE WHEN v_booking IS NULL;

            v_total := 0;
            FOR v_seat IN
                SELECT s."ID", CASE WHEN rw."Type" = 'VIP' THEN 150000 ELSE 120000 END AS price
                FROM "Seat" s JOIN "Rows" rw ON rw."ID" = s."RowID"
                JOIN "Showtime" st ON st."RoomID" = rw."RoomID" AND st."ID" = v_showtime
                WHERE s."Status" = 'Available'
                  AND NOT EXISTS (SELECT 1 FROM "BookingSeatsDetail" d JOIN "Booking" b ON b."ID" = d."BookingID"
                                  WHERE b."ShowtimeID" = v_showtime AND d."SeatID" = s."ID")
                ORDER BY random() LIMIT (1 + floor(random() * 3))::int
            LOOP
                INSERT INTO "BookingSeatsDetail" ("SeatID","Price","BookingID") VALUES (v_seat."ID", v_seat.price, v_booking);
                v_total := v_total + v_seat.price;
            END LOOP;

            IF random() < 0.6 THEN
                INSERT INTO "BookingItem" ("FoodAndDrinksID","Quantity","Price","BookingID")
                SELECT f."ID", 1, f."Price", v_booking FROM "FoodAndDrinks" f WHERE f."Status" = 'Active' ORDER BY random() LIMIT 1;
                v_total := v_total + (SELECT "Price" FROM "BookingItem" WHERE "BookingID" = v_booking LIMIT 1);
            END IF;

            UPDATE "Booking" SET "TotalPrice" = v_total WHERE "ID" = v_booking;
            INSERT INTO "Payment" ("BookingID","Amount","DiscountID") VALUES (v_booking, v_total, NULL);
        END LOOP;
    END LOOP;
    DELETE FROM "Payment" WHERE "BookingID" IN (SELECT "ID" FROM "Booking" WHERE "TotalPrice" = 0);
    DELETE FROM "BookingItem" WHERE "BookingID" IN (SELECT "ID" FROM "Booking" WHERE "TotalPrice" = 0);
    DELETE FROM "Booking" WHERE "TotalPrice" = 0;


    -- -----------------------------------------------------------------
    -- Đánh giá: khách đã xem (vé Confirmed) đánh giá phim
    -- -----------------------------------------------------------------
    INSERT INTO "Feedback" ("UserID","MovieID","Comments","CreateAt","Rate")
    SELECT DISTINCT ON (b."UserID", st."MovieID")
        b."UserID", st."MovieID",
        (ARRAY['Phim quá hay, xem xong vẫn còn nổi da gà!',
               'Hình ảnh và âm thanh tuyệt vời, rất đáng tiền vé.',
               'Cốt truyện cuốn hút, diễn viên diễn xuất tốt.',
               'Khá ổn, đoạn giữa hơi chậm nhưng cái kết rất đã.',
               'Xem cùng bạn bè cực vui, sẽ quay lại rạp xem lần nữa.',
               'Nhạc phim hay, phòng chiếu sạch sẽ, ghế êm.'])[1 + floor(random() * 6)::int],
        st."Date" + st."EndTime" + interval '2 hours',
        (ARRAY[5,5,4,4,4,3])[1 + floor(random() * 6)::int]
    FROM "Booking" b JOIN "Showtime" st ON st."ID" = b."ShowtimeID"
    WHERE b."Status" = 'Confirmed'
    ORDER BY b."UserID", st."MovieID", b."ID";
END $$;
