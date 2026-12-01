
(function () {
    'use strict';

    if (window.lampa_ptbr_catalog_started) return;
    window.lampa_ptbr_catalog_started = true;

    function init() {
        if (!window.Lampa || !Lampa.Component || !Lampa.Activity) return;

        function escapeHTML(value) {
            return String(value || '').replace(/[&<>"']/g, function (c) {
                return {
                    '&': '&amp;', '<': '&lt;', '>': '&gt;',
                    '"': '&quot;', "'": '&#39;'
                }[c];
            });
        }

        function CatalogScreen(object) {
            var self = this;
            var scroll = new Lampa.Scroll({ mask: true, over: true });
            var net = new Lampa.Reguest();
            var alive = true;
            var search = object.search || '';
            var page = 1;

            this.create = function () {
                self.activity.loader(true);
                self.load();
                return self.render();
            };

            this.render = function () {
                return scroll.render();
            };

            this.load = function () {
                var query = 'mediatype:movies AND language:por AND licenseurl:"http://creativecommons.org/publicdomain/mark/1.0/"';

                if (search) {
                    query += ' AND title:(' +
                        search.replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, ' ') +
                        ')';
                }

                var url = 'https://archive.org/advancedsearch.php?q=' +
                    encodeURIComponent(query) +
                    '&fl[]=identifier&fl[]=title&fl[]=year&fl[]=licenseurl' +
                    '&rows=40&page=' + page + '&output=json';

                net.get(url, function (data) {
                    if (!alive) return;

                    self.activity.loader(false);

                    var docs = data && data.response &&
                        data.response.docs ? data.response.docs : [];

                    if (!docs.length) {
                        self.activity.empty();
                        return;
                    }

                    docs.forEach(function (item) {
                        var title = item.title || item.identifier;
                        var year = item.year || 'Ano não informado';

                        var card = $(
                            '<div class="selector ptbr-card">' +
                                '<div class="ptbr-card__title"></div>' +
                                '<div class="ptbr-card__info"></div>' +
                            '</div>'
                        );

                        card.find('.ptbr-card__title').text(title);
                        card.find('.ptbr-card__info').text(
                            year + ' • Português nos metadados'
                        );

                        card.on('hover:enter', function () {
                            Lampa.Activity.push({
                                url: '',
                                title: title,
                                component: 'ptbr_detail',
                                item: item,
                                page: 1
                            });
                        });

                        scroll.append(card);
                    });
                }, function () {
                    if (!alive) return;
                    self.activity.loader(false);
                    self.activity.empty();
                });
            };

            this.destroy = function () {
                alive = false;
                net.clear();
                scroll.destroy();
            };
        }

        function DetailScreen(object) {
            var self = this;
            var item = object.item;
            var html = $('<div class="ptbr-detail"></div>');

            this.create = function () {
                var title = item.title || item.identifier;

                html.append(
                    $('<h2></h2>').text(title)
                );

                html.append(
                    $('<p></p>').text(
                        'Idioma indicado nos metadados: português. ' +
                        'Confirme se o arquivo possui áudio brasileiro.'
                    )
                );

                var button = $('<div class="selector ptbr-card">Consultar arquivos disponíveis</div>');

                button.on('hover:enter', function () {
                    self.activity.loader(true);

                    var request = new Lampa.Reguest();

                    request.get(
                        'https://archive.org/metadata/' +
                        encodeURIComponent(item.identifier),
                        function (data) {
                            self.activity.loader(false);

                            var files = data && data.files ? data.files : [];

                            var videos = files.filter(function (file) {
                                return file.name &&
                                    /\.(mp4|m4v|webm)$/i.test(file.name);
                            });

                            if (!videos.length) {
                                Lampa.Noty.show('Nenhum vídeo compatível encontrado.');
                                return;
                            }

                            var options = videos.map(function (file) {
                                return {
                                    title: file.name,
                                    file: file
                                };
                            });

                            Lampa.Select.show({
                                title: 'Arquivos disponíveis',
                                items: options,
                                onSelect: function (selected) {
                                    var filename = selected.file.name
                                        .split('/')
                                        .map(encodeURIComponent)
                                        .join('/');

                                    var video = 'https://archive.org/download/' +
                                        encodeURIComponent(item.identifier) +
                                        '/' + filename;

                                    Lampa.Player.play({
                                        url: video,
                                        title: title
                                    });
                                }
                            });
                        },
                        function () {
                            self.activity.loader(false);
                            Lampa.Noty.show('Erro ao consultar os arquivos.');
                        }
                    );
                });

                html.append(button);
                return self.render();
            };

            this.render = function () {
                return html;
            };

            this.destroy = function () {
                html.remove();
            };
        }

        if (!Lampa.Component.get('ptbr_catalog')) {
            Lampa.Component.add('ptbr_catalog', CatalogScreen);
        }

        if (!Lampa.Component.get('ptbr_detail')) {
            Lampa.Component.add('ptbr_detail', DetailScreen);
        }

        if (!document.getElementById('ptbr-catalog-style')) {
            $('head').append(
                '<style id="ptbr-catalog-style">' +
                '.ptbr-card{padding:18px;margin:8px 0;' +
                'background:rgba(255,255,255,.08);border-radius:6px}' +
                '.ptbr-card__title{font-size:1.1em;font-weight:bold}' +
                '.ptbr-card__info{font-size:.85em;opacity:.7;margin-top:6px}' +
                '.ptbr-detail{padding:20px;color:inherit}' +
                '</style>'
            );
        }

        var menu = $('.menu .menu__list').eq(0);

        if (menu.length && !menu.find('.ptbr-catalog-button').length) {
            var button = $(
                '<li class="menu__item selector ptbr-catalog-button">' +
                    '<div class="menu__text">Catálogo PT-BR</div>' +
                '</li>'
            );

            button.on('hover:enter', function () {
                Lampa.Activity.push({
                    url: '',
                    title: 'Catálogo PT-BR',
                    component: 'ptbr_catalog',
                    page: 1
                });
            });

            menu.append(button);
        }
    }

    if (window.appready) {
        init();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') init();
        });
    }
})();
