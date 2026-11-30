-- Synthetic rehearsal data for the separate sandbox project.
insert into leonida.campaign (id, title, settings)
values ('main', 'Leonida Sandbox', '{"status":"prelaunch"}');

insert into leonida.characters (id, name, controller, details, visibility)
values ('sandbox-driver', 'Test Driver', 'player', '{}', 'player');

insert into leonida.accounts (id, character_id, kind, opening_balance, visibility)
values ('sandbox-cash', 'sandbox-driver', 'cash', 100.00, 'player'),
       ('sandbox-bank', 'sandbox-driver', 'bank', 0.00, 'player');

insert into leonida.assets (id, character_id, kind, tenure, details, visibility)
values ('sandbox-vehicle', 'sandbox-driver', 'vehicle', 'owned',
        '{"make":"Test","model":"Vehicle","mechanical":"sound","cosmetic":"clean"}', 'player');

select leonida.capture_checkpoint('sandbox-baseline');
